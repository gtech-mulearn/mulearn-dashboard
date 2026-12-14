import { env } from "../../config/env";
import { authStore, postAuthMessage } from "../lib/auth";
import { endpoints } from "./endpoints";
import { ApiError } from "./errors";

// One token refresh at a time, inside a tab and across tabs (ADR-010, issue 0023).
// - A refresh starts from the access token the failed request was sent with. If the stored one
//   differs, another request or tab has already replaced it, and that one is used without a call.
// - Inside a tab, concurrent callers share one promise (inFlight).
// - Across tabs, a Web Locks lock lets one tab refresh at a time. The lock is held until the
//   refresh request has settled, and the request is cut off after REFRESH_TIMEOUT_MS. So two tabs
//   never send the same refresh token at once, and a stuck request holds the others up only that long.
// - A tab that has to wait for the lock is waiting behind another tab's refresh with the same
//   refresh token, and never sends that token itself: it uses the token the other tab stored, stops
//   if that tab signed out, and otherwise reports that the refresh couldn't be done.
// - A refresh acts only on the session it started with. If the refresh token changed while its
//   request was out (another tab signed out or in), the answer is dropped: it neither replaces nor
//   ends the session now in the cookies.
// - Only the backend refusing the refresh token ends the session: this tab gets null and signs out
//   through the API client, and the other tabs get "signed-out" (src/lib/auth/auth-channel.ts).
//   A network error, a timeout, a 5xx or anything else keeps the session, and the refresh rejects
//   with an ApiError of kind "unavailable". After a refresh, the tab posts "refreshed".
// - Where navigator.locks doesn't exist, the refresh runs without a lock and posts no messages.

export const REFRESH_LOCK = "mulearn-token-refresh";

/** The longest a refresh request may take. Then it is cut off, the session kept and the lock released. */
export const REFRESH_TIMEOUT_MS = 15_000;

export const REFRESH_UNAVAILABLE_MESSAGE =
  "Couldn't renew your session right now. Please try again.";

/**
 * The statuses the backend refuses a refresh token with, together with its failure envelope
 * (`hasError: true`). The authserver's get-access-token answers 400 for an invalid, expired,
 * revoked or wrong-type token and for an unknown user; 401 and 403 are its token errors elsewhere.
 * The same status without the envelope comes from something in between, not from the backend.
 */
const REFUSED_STATUSES = new Set([400, 401, 403]);

type Outcome =
  | { status: "ok"; accessToken: string; refreshToken?: string }
  | { status: "refused" }
  | { status: "unavailable"; error: ApiError };

let inFlight: Promise<string | null> | null = null;
let inFlightForToken: string | null = null;

/**
 * A new access token after a request sent with `failedWith` was refused as expired. Pass the token
 * the request was sent with, not the one stored now: another tab may have replaced it while the
 * request was out, and then that one is used instead of a second refresh.
 *
 * Resolves to the token to retry with, or to null when the session is over: the backend refused the
 * refresh token, or another tab signed out. The caller then signs this tab out.
 *
 * Rejects with an ApiError of kind "unavailable" when the refresh couldn't be done: a network
 * error, a timeout, a 5xx. The session is kept; the caller shows the error, and the next expired
 * request refreshes again.
 */
export function refreshAccessToken(
  failedWith: string | undefined,
): Promise<string | null> {
  const refreshToken = authStore.getRefreshToken();
  if (!refreshToken) return Promise.resolve(null);
  const current = authStore.getAccessToken();
  if (current && current !== failedWith) return Promise.resolve(current);
  if (inFlight && inFlightForToken === refreshToken) return inFlight;

  inFlightForToken = refreshToken;
  inFlight = refreshOnce(failedWith).finally(() => {
    inFlight = null;
    inFlightForToken = null;
  });
  return inFlight;
}

async function refreshOnce(
  failedWith: string | undefined,
): Promise<string | null> {
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  const outcome = locks
    ? await refreshWithLock(locks, failedWith)
    : await refreshSession(failedWith, false);
  if (outcome.status === "unavailable") throw outcome.error;
  return outcome.status === "ok" ? outcome.accessToken : null;
}

async function refreshWithLock(
  locks: LockManager,
  failedWith: string | undefined,
): Promise<Outcome> {
  const granted = await locks.request(
    REFRESH_LOCK,
    { ifAvailable: true },
    (lock) => (lock ? refreshSession(failedWith, true) : null),
  );
  if (granted) return granted;
  // Another tab holds the lock: it is refreshing with the same refresh token. Wait for it, then act
  // on what it left in the cookies, without sending the token again.
  return locks.request(REFRESH_LOCK, () => afterOtherTab(failedWith));
}

function afterOtherTab(failedWith: string | undefined): Outcome {
  // Neither a new token nor a sign-out: the other tab's refresh couldn't be done either.
  return settledElsewhere(failedWith) ?? unavailable();
}

/**
 * What the cookies already decide, without a call: another tab signed out (no refresh token), or
 * the access token `failedWith` was refused for has been replaced.
 */
function settledElsewhere(failedWith: string | undefined): Outcome | undefined {
  if (!authStore.getRefreshToken()) return { status: "refused" };
  const current = authStore.getAccessToken();
  if (current && current !== failedWith) {
    return { status: "ok", accessToken: current };
  }
  return undefined;
}

/** Runs inside the lock, where there is one; `announce` tells the other tabs the outcome. */
async function refreshSession(
  failedWith: string | undefined,
  announce: boolean,
): Promise<Outcome> {
  const settled = settledElsewhere(failedWith);
  if (settled) return settled;
  const refreshToken = authStore.getRefreshToken();
  if (!refreshToken) return { status: "refused" };

  const answer = await requestAccessToken(refreshToken);

  if (authStore.getRefreshToken() !== refreshToken) {
    // The session changed while the request was out: another tab signed out, or signed in again.
    // The answer belongs to the old session, so it neither replaces nor ends the one there now.
    return settledElsewhere(failedWith) ?? unavailable();
  }
  if (answer.status === "ok") {
    authStore.setTokens(
      answer.accessToken,
      answer.refreshToken ?? refreshToken,
    );
    if (announce) postAuthMessage("refreshed");
    return answer;
  }
  if (answer.status === "refused") {
    // Cleared before the lock passes on, so a waiting tab sees the session has ended.
    authStore.clearTokens();
    if (announce) postAuthMessage("signed-out");
    return answer;
  }
  // Not done, but something else may have replaced the token meanwhile, such as the refresh route.
  return settledElsewhere(failedWith) ?? answer;
}

/** Ask the backend for a new access token, cut off after REFRESH_TIMEOUT_MS. Never rejects. */
async function requestAccessToken(refreshToken: string): Promise<Outcome> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<Outcome>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(unavailable());
    }, REFRESH_TIMEOUT_MS);
  });
  try {
    // The race also ends the wait for a request that ignores the abort.
    return await Promise.race([
      send(refreshToken, controller.signal),
      timedOut,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function send(
  refreshToken: string,
  signal: AbortSignal,
): Promise<Outcome> {
  try {
    const res = await fetch(
      `${env.NEXT_PUBLIC_DJANGO_API_URL}${endpoints.auth.refreshToken}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
        cache: "no-store",
        signal,
      },
    );
    const body: unknown = await res.json().catch(() => null);
    return outcomeOf(res.status, body);
  } catch {
    // A network error, or the request was cut off.
    return unavailable();
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}

function outcomeOf(status: number, body: unknown): Outcome {
  const envelope = isRecord(body) ? body : null;
  const response =
    envelope && isRecord(envelope.response) ? envelope.response : null;
  const accessToken = nonEmptyString(response?.accessToken);
  if (status >= 200 && status < 300 && accessToken) {
    return {
      status: "ok",
      accessToken,
      refreshToken: nonEmptyString(response?.refreshToken),
    };
  }
  if (REFUSED_STATUSES.has(status) && envelope?.hasError === true) {
    return { status: "refused" };
  }
  return unavailable(nonEmptyString(envelope?.requestId));
}

function unavailable(requestId?: string): Outcome {
  return {
    status: "unavailable",
    error: new ApiError(503, REFRESH_UNAVAILABLE_MESSAGE, undefined, {
      kind: "unavailable",
      endpoint: endpoints.auth.refreshToken,
      requestId,
    }),
  };
}
