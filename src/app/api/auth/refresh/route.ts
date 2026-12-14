/**
 * Token Refresh Route Handler
 *
 * 📍 src/app/api/auth/refresh/route.ts
 *
 * Called by middleware when a role-protected route is accessed but the
 * accessToken cookie is absent (expired) while a refreshToken is still present.
 *
 * Flow:
 *   1. Read refreshToken from cookies.
 *   2. Exchange it for a new accessToken via the backend.
 *   3. Set the new accessToken as a server-side cookie.
 *   4. Redirect the user back to the originally requested route (ruri param).
 *
 * If the backend refuses the refresh token, or there is none, clear the session and redirect to
 * /login. If the backend can't be reached (a network error, a timeout, a 5xx or a 429: see
 * api/refresh-outcome.ts), keep the cookies and answer 503 with Retry-After and a page whose link
 * tries this route again (issue 0042). Redirecting to the return path instead would bring the
 * expired token straight back here; redirecting to /login would end a session nothing refused.
 *
 * The `ruri` round trip preserves the original query string (see
 * lib/auth/return-path.ts). An OAuth callback like
 * /dashboard/connect-discord?code=… is worthless once `code` is dropped.
 */

import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { refreshAccessTokenServer } from "@/api/refresh.server";
import { sanitizeReturnPath } from "@/lib/auth/return-path";
import {
  clearServerSession,
  REFRESH_TOKEN_COOKIE,
  setServerAccessToken,
} from "@/lib/auth/token-cookies";

/**
 * Redirect to a path on whatever origin the browser is already on.
 *
 * Deliberately NOT `NextResponse.redirect(new URL(path, request.url))`. On
 * Netlify's Next runtime `request.url` inside a route handler is rebuilt from
 * the deploy's own URL — the immutable `<deploy-id>--<site>.netlify.app`
 * permalink — not the custom domain that was requested. Resolving against it
 * emitted an absolute, cross-origin Location that moved users off
 * app.mulearn.org mid-session: their auth cookies stayed on the original
 * origin, the Discord callback (whose redirect_uri is fixed to app.mulearn.org)
 * came back to a different origin than the one holding them, and every
 * subsequent history entry — so every Back press — was stuck on a frozen build.
 *
 * A relative Location is valid per RFC 7231 §7.1.2 and the browser resolves it
 * against the current origin, which sidesteps having to trust a forwarded-host
 * header to reconstruct the public URL.
 *
 * `path` must be same-origin: a leading "/" and never "//" (protocol-relative).
 * Every caller below builds it from sanitizeReturnPath, which guarantees an
 * allowlisted, slash-stripped path.
 */
function redirectToPath(path: string): NextResponse {
  return new NextResponse(null, {
    status: 307,
    headers: { Location: path },
  });
}

/** How long the 503 asks the browser to wait when the backend gave no wait of its own. */
export const UNAVAILABLE_RETRY_AFTER_SECONDS = 5;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * The page for a refresh that couldn't be done. Its link runs this route again for the same
 * return path. It doesn't retry by itself: a user who waits sees the same page, not a loop.
 */
function unavailablePage(returnPath: string, retryAfter: number): NextResponse {
  const retryPath = `/api/auth/refresh?${new URLSearchParams({ ruri: returnPath })}`;
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Can't reach sign-in</title>
</head>
<body style="font-family:system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1.5rem;line-height:1.5">
<h1 style="font-size:1.25rem">We can't reach sign-in right now</h1>
<p>You're still signed in. Wait a few seconds, then try again.</p>
<p><a href="${escapeHtml(retryPath)}">Try again</a></p>
</body>
</html>
`;
  return new NextResponse(html, {
    status: 503,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Retry-After": String(retryAfter),
    },
  });
}

/** `/login?ruri=…`, with the return path encoded as a single query value. */
function loginPathWithReturn(returnPath: string): string {
  return `/login?${new URLSearchParams({ ruri: returnPath })}`;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const rawPath = searchParams.get("ruri") ?? "dashboard";
  const returnPath = sanitizeReturnPath(rawPath);

  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE.name)?.value;

  // Clear every auth cookie before redirecting to /login. The proxy treats a
  // lingering (even expired) accessToken as "logged in" and bounces /login back
  // to /dashboard, so leaving it behind would create a redirect loop.
  const clearAuthCookies = () => clearServerSession(cookieStore);

  if (!refreshToken) {
    clearAuthCookies();
    return redirectToPath(loginPathWithReturn(returnPath));
  }

  const outcome = await refreshAccessTokenServer(refreshToken);

  if (outcome.status === "unavailable") {
    return unavailablePage(
      returnPath,
      outcome.error.retryAfter ?? UNAVAILABLE_RETRY_AFTER_SECONDS,
    );
  }

  if (outcome.status === "refused") {
    clearAuthCookies();
    return redirectToPath(loginPathWithReturn(returnPath));
  }

  // Same options as sign-in (lib/auth/token-cookies.ts): a readable access
  // cookie that expires with its 15-minute JWT, plus the session flag.
  setServerAccessToken(cookieStore, outcome.accessToken);

  return redirectToPath(`/${returnPath}`);
}
