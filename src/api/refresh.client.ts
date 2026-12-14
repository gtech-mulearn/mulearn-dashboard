import { env } from "../../config/env";
import { authStore, postAuthMessage } from "../lib/auth";
import { endpoints } from "./endpoints";
import type { ApiError } from "./errors";
import {
  isWorthRetrying,
  REFRESH_TIMEOUT_MS,
  type RefreshOutcome,
  refreshOutcomeOf,
  refreshRateLimited,
  refreshUnavailable,
} from "./refresh-outcome";

// One token refresh at a time, inside a tab and across tabs (ADR-010, issue 0023).
// - A refresh starts from the access token the failed request was sent with. If the stored one
//   differs, another request or tab has already replaced it, and that one is used without a call.
// - Inside a tab, concurrent callers share one promise (inFlight).
// - Across tabs, a Web Locks lock lets one tab refresh at a time. The lock is held until the
//   refresh has settled, and each request is cut off after REFRESH_TIMEOUT_MS, so a stuck request
//   holds the others up only that long. Cutting a request off doesn't stop it on the server, so
//   after the cutoff another request with the same refresh token may overlap one still running
//   there. Harmless while get-access-token returns the refresh token it was sent; once refresh
//   tokens rotate with reuse detection (key separation, phase 2), that overlap has to be handled.
// - A tab that has to wait for the lock is waiting behind another tab's refresh with the same
//   refresh token, and never sends that token itself: it uses the token the other tab stored, stops
//   if that tab signed out, and otherwise reports what that tab's refresh ended with. The tab
//   holding the lock leaves a refresh that couldn't be done in localStorage (REFRESH_FAILURE_KEY)
//   before it releases the lock, so a 429 reaches the waiting tabs with the wait it asked for.
// - A refresh acts only on the session it started with. If the refresh token changed while its
//   request was out (another tab signed out or in), the answer is dropped: it neither replaces nor
//   ends the session now in the cookies.
// - Only the backend refusing the refresh token ends the session: this tab gets null and signs out
//   through the API client, and the other tabs get "signed-out" (src/lib/auth/auth-channel.ts).
//   A network error, a timeout, a 5xx or anything else keeps the session: the refresh is tried once
//   more after REFRESH_RETRY_DELAY_MS, still holding the lock, and then rejects with an ApiError of
//   kind "unavailable". A 429 isn't tried again: it rejects at once with kind "rate_limited" and
//   the wait it asked for. What counts as refused is in refresh-outcome.ts. After a refresh, the
//   tab posts "refreshed".
// - Where navigator.locks doesn't exist, the refresh runs without a lock and posts no messages.

export const REFRESH_LOCK = "mulearn-token-refresh";

/** Where the tab holding the lock leaves a refresh that couldn't be done, for the tabs behind it. */
export const REFRESH_FAILURE_KEY = "mulearn-token-refresh-failure";

/** How long to wait before the one retry of a refresh that couldn't be done (issue 0042). */
export const REFRESH_RETRY_DELAY_MS = 2_000;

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
 * Rejects with an ApiError of kind "unavailable" when the refresh couldn't be done twice in a row
 * (a network error, a timeout, a 5xx), or of kind "rate_limited" after a 429. The session is kept;
 * the caller shows the error, and the next expired request refreshes again.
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
): Promise<RefreshOutcome> {
  const granted = await locks.request(
    REFRESH_LOCK,
    { ifAvailable: true },
    async (lock) =>
      lock ? leaveForWaitingTabs(await refreshSession(failedWith, true)) : null,
  );
  if (granted) return granted;
  // Another tab holds the lock: it is refreshing with the same refresh token. Wait for it, then act
  // on what it left, without sending the token again.
  const waitingSince = Date.now();
  return locks.request(REFRESH_LOCK, () =>
    afterOtherTab(failedWith, waitingSince),
  );
}

function afterOtherTab(
  failedWith: string | undefined,
  waitingSince: number,
): RefreshOutcome {
  // Neither a new token nor a sign-out: the other tab's refresh couldn't be done either.
  return (
    settledElsewhere(failedWith) ??
    failureLeftSince(waitingSince) ??
    refreshUnavailable()
  );
}

type LeftFailure = {
  settledAt: number;
  rateLimited: boolean;
  retryAfter?: number;
  requestId?: string;
};

/** Runs before the lock is released: a refresh that couldn't be done is left for the waiting tabs. */
function leaveForWaitingTabs(outcome: RefreshOutcome): RefreshOutcome {
  if (outcome.status === "unavailable") writeFailure(outcome.error);
  return outcome;
}

function writeFailure(error: ApiError): void {
  const left: LeftFailure = {
    settledAt: Date.now(),
    rateLimited: error.kind === "rate_limited",
    retryAfter: error.retryAfter,
    requestId: error.requestId,
  };
  try {
    localStorage.setItem(REFRESH_FAILURE_KEY, JSON.stringify(left));
  } catch {
    // Storage is off or full: the waiting tabs report a plain "couldn't be done".
  }
}

/** The failure a tab left while this one waited, with what is left of its wait; else undefined. */
function failureLeftSince(waitingSince: number): RefreshOutcome | undefined {
  let left: Partial<LeftFailure> | null;
  try {
    left = JSON.parse(localStorage.getItem(REFRESH_FAILURE_KEY) ?? "null");
  } catch {
    return undefined;
  }
  if (typeof left?.settledAt !== "number" || left.settledAt < waitingSince) {
    return undefined;
  }
  const requestId =
    typeof left.requestId === "string" ? left.requestId : undefined;
  if (!left.rateLimited || typeof left.retryAfter !== "number") {
    return refreshUnavailable(requestId);
  }
  // What is left of the wait, at least a second, as parseRetryAfter gives it.
  const waited = (Date.now() - left.settledAt) / 1000;
  return refreshRateLimited(
    Math.max(1, Math.ceil(left.retryAfter - waited)),
    requestId,
  );
}

/**
 * What the cookies already decide, without a call: another tab signed out (no refresh token), or
 * the access token `failedWith` was refused for has been replaced.
 */
function settledElsewhere(
  failedWith: string | undefined,
): RefreshOutcome | undefined {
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
): Promise<RefreshOutcome> {
  const settled = settledElsewhere(failedWith);
  if (settled) return settled;
  const refreshToken = authStore.getRefreshToken();
  if (!refreshToken) return { status: "refused" };

  let answer = await requestAccessToken(refreshToken);
  if (isWorthRetrying(answer) && authStore.getRefreshToken() === refreshToken) {
    await wait(REFRESH_RETRY_DELAY_MS);
    const meanwhile = settledElsewhere(failedWith);
    if (meanwhile) return meanwhile;
    if (authStore.getRefreshToken() === refreshToken) {
      answer = await requestAccessToken(refreshToken);
    }
  }

  if (authStore.getRefreshToken() !== refreshToken) {
    // The session changed while the request was out: another tab signed out, or signed in again.
    // The answer belongs to the old session, so it neither replaces nor ends the one there now.
    return settledElsewhere(failedWith) ?? refreshUnavailable();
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

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Ask the backend for a new access token, cut off after REFRESH_TIMEOUT_MS. Never rejects. */
async function requestAccessToken(
  refreshToken: string,
): Promise<RefreshOutcome> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<RefreshOutcome>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(refreshUnavailable());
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
): Promise<RefreshOutcome> {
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
    return refreshOutcomeOf(res.status, body, res.headers);
  } catch {
    // A network error, or the request was cut off.
    return refreshUnavailable();
  }
}
