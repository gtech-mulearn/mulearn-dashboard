// Renew the access token on the server: for the refresh route and the server API client.
// The outcome means what it means in the browser (refresh-outcome.ts, issue 0042): only "refused"
// ends the session; "unavailable" keeps it.

import { getBaseUrl } from "./base-url.server";
import {
  REFRESH_TIMEOUT_MS,
  type RefreshOutcome,
  refreshOutcomeOf,
  refreshUnavailable,
} from "./refresh-outcome";

export async function refreshAccessTokenServer(
  refreshToken: string,
): Promise<RefreshOutcome> {
  try {
    const res = await fetch(`${getBaseUrl()}/api/v1/auth/get-access-token/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
      signal: AbortSignal.timeout(REFRESH_TIMEOUT_MS),
    });
    const body: unknown = await res.json().catch(() => null);
    return refreshOutcomeOf(res.status, body, res.headers);
  } catch {
    // A network error, or the request timed out.
    return refreshUnavailable();
  }
}
