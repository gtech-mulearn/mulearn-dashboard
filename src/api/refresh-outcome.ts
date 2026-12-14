// What an answer from the authserver's get-access-token means for the session, the same in the
// browser (refresh.client.ts) and on the server (refresh.server.ts) (issue 0042).
// - ok: a 2xx with an access token.
// - refused: the backend refused the refresh token, with a 400, 401 or 403 and its failure envelope
//   (hasError: true). The authserver answers 400 for an invalid, expired, revoked or wrong-type token
//   and for an unknown user. Only this ends the session.
// - unavailable: anything else, such as a network error, a timeout, a 5xx, a 4xx without the
//   envelope (from something in between, not the backend) or a 2xx without a token. The session is
//   kept. A 429 is unavailable too, with kind "rate_limited" and its wait, and isn't retried.

import { endpoints } from "./endpoints";
import { ApiError, parseRetryAfter, rateLimitedMessage } from "./errors";

/** The longest a refresh request may take. Then it is cut off and the session kept. */
export const REFRESH_TIMEOUT_MS = 15_000;

export const REFRESH_UNAVAILABLE_MESSAGE =
  "Couldn't renew your session right now. Please try again.";

const REFUSED_STATUSES = new Set([400, 401, 403]);

export type RefreshOutcome =
  | { status: "ok"; accessToken: string; refreshToken?: string }
  | { status: "refused" }
  | { status: "unavailable"; error: ApiError };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}

/** The outcome of one answer: its status, parsed body (null when it isn't JSON) and headers. */
export function refreshOutcomeOf(
  status: number,
  body: unknown,
  headers?: Headers,
): RefreshOutcome {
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
  const requestId = nonEmptyString(envelope?.requestId);
  if (status === 429) {
    return refreshRateLimited(
      parseRetryAfter(headers?.get("Retry-After")),
      requestId,
    );
  }
  return refreshUnavailable(requestId);
}

/** The backend answered 429: wait `retryAfter` seconds before trying again. */
export function refreshRateLimited(
  retryAfter: number,
  requestId?: string,
): RefreshOutcome {
  return {
    status: "unavailable",
    error: new ApiError(429, rateLimitedMessage(retryAfter), undefined, {
      kind: "rate_limited",
      retryAfter,
      endpoint: endpoints.auth.refreshToken,
      requestId,
    }),
  };
}

/** The refresh couldn't be done: a network error, a timeout or an answer that decides nothing. */
export function refreshUnavailable(requestId?: string): RefreshOutcome {
  return {
    status: "unavailable",
    error: new ApiError(503, REFRESH_UNAVAILABLE_MESSAGE, undefined, {
      kind: "unavailable",
      endpoint: endpoints.auth.refreshToken,
      requestId,
    }),
  };
}

/** Whether trying again soon could help: not after a 429, which says how long to wait. */
export function isWorthRetrying(outcome: RefreshOutcome): boolean {
  return (
    outcome.status === "unavailable" && outcome.error.kind === "unavailable"
  );
}
