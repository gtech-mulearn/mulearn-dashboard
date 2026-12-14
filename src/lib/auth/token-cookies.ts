/**
 * Token cookies: the only place their options live (ADR-008).
 *
 * 📍 src/lib/auth/token-cookies.ts
 *
 * Every path that sets or clears a token cookie, in the browser (js-cookie) or
 * on the server (`cookies()` from next/headers), goes through these helpers, so
 * a cookie has the same lifetime and flags whichever path set it last.
 *
 * - The access cookie stays readable by the page (`httpOnly: false`): the
 *   browser calls the backend directly and needs it for the bearer header
 *   (ADR-007). Its lifetime matches the JWT's: 15 minutes.
 * - The refresh cookie keeps its sign-in behaviour: 7 days, readable, because
 *   the client refresh flow (src/api/refresh.client.ts) sends it.
 *
 * `sameSite: "lax"` is deliberate — do NOT "harden" this to "strict".
 * Strict cookies are withheld on cross-site top-level navigations, which is
 * exactly what an OAuth callback is. Under Strict, Discord's redirect back to
 * /dashboard/connect-discord?code=… arrived with no accessToken AND no
 * refreshToken, so the edge proxy read a logged-in user as logged out and
 * bounced them to /login — the Connect Discord flow could never complete.
 * Lax still blocks the cases that matter for CSRF (cross-site POSTs, iframes,
 * subresource requests) and only relaxes top-level GET navigations. Any
 * inbound redirect — payment callbacks, SSO, magic links — depends on this.
 */

import Cookies from "js-cookie";

export interface TokenCookie {
  readonly name: string;
  readonly maxAgeSeconds: number;
  readonly httpOnly: false;
  readonly sameSite: "lax";
  readonly secure: boolean;
  readonly path: "/";
}

const MINUTE = 60;
const DAY = 24 * 60 * MINUTE;

const shared = {
  httpOnly: false,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
} as const;

/** JWT access token, sent as the bearer header. */
export const ACCESS_TOKEN_COOKIE: TokenCookie = {
  name: "accessToken",
  maxAgeSeconds: 15 * MINUTE,
  ...shared,
};

/** Refresh token, exchanged for a new access token. */
export const REFRESH_TOKEN_COOKIE: TokenCookie = {
  name: "refreshToken",
  maxAgeSeconds: 7 * DAY,
  ...shared,
};

/**
 * Client-readable "has a session" flag. Outlives the access token so guards
 * can tell a session exists and let the refresh flow run.
 */
export const SESSION_FLAG_COOKIE: TokenCookie = {
  name: "isAuthenticated",
  maxAgeSeconds: DAY,
  ...shared,
};

/**
 * Not a token: a client refresh that couldn't be done, left by the tab that held the refresh lock
 * for the tabs waiting behind it (src/api/refresh.client.ts). They read it as soon as the lock
 * passes to them, so two minutes is ample.
 */
export const REFRESH_FAILURE_COOKIE: TokenCookie = {
  name: "refreshFailure",
  maxAgeSeconds: 2 * MINUTE,
  ...shared,
};

/** Short-lived token carrying a Google sign-up into registration. */
export const TEMP_TOKEN_COOKIE: TokenCookie = {
  name: "tempToken",
  maxAgeSeconds: 15 * MINUTE,
  ...shared,
};

/** Flags a cookie is set with, minus its lifetime. Deleting needs the same path. */
function flags(cookie: TokenCookie) {
  return {
    secure: cookie.secure,
    sameSite: cookie.sameSite,
    path: cookie.path,
  };
}

// ─── Client (js-cookie) ────────────────────────────────────

export function getTokenCookie(cookie: TokenCookie): string | undefined {
  return Cookies.get(cookie.name);
}

export function setTokenCookie(cookie: TokenCookie, value: string): void {
  // js-cookie takes `expires` in days. It cannot set httpOnly, and every token
  // cookie is readable anyway, so the flag is not passed.
  Cookies.set(cookie.name, value, {
    ...flags(cookie),
    expires: cookie.maxAgeSeconds / DAY,
  });
}

export function removeTokenCookie(cookie: TokenCookie): void {
  Cookies.remove(cookie.name, flags(cookie));
}

/** After sign-in or a client refresh: access, refresh and the session flag. */
export function setClientSession(accessToken: string, refreshToken: string) {
  setTokenCookie(ACCESS_TOKEN_COOKIE, accessToken);
  setTokenCookie(REFRESH_TOKEN_COOKIE, refreshToken);
  setTokenCookie(SESSION_FLAG_COOKIE, "true");
}

/** Sign-out in the browser: every token cookie. */
export function clearClientSession() {
  removeTokenCookie(ACCESS_TOKEN_COOKIE);
  removeTokenCookie(REFRESH_TOKEN_COOKIE);
  removeTokenCookie(SESSION_FLAG_COOKIE);
  removeTokenCookie(TEMP_TOKEN_COOKIE);
}

// ─── Server (cookies() from next/headers) ──────────────────

/**
 * The part of Next's cookie store these helpers use. Pass `await cookies()`.
 * Setting throws in a Server Component; callers that can run there must catch.
 */
export interface ServerCookieStore {
  set(
    name: string,
    value: string,
    options: {
      httpOnly: boolean;
      secure: boolean;
      sameSite: "lax";
      path: string;
      expires: Date;
    },
  ): unknown;
  delete(options: {
    name: string;
    secure: boolean;
    sameSite: "lax";
    path: string;
  }): unknown;
}

export function setTokenCookieOnServer(
  store: ServerCookieStore,
  cookie: TokenCookie,
  value: string,
): void {
  store.set(cookie.name, value, {
    httpOnly: cookie.httpOnly,
    ...flags(cookie),
    expires: new Date(Date.now() + cookie.maxAgeSeconds * 1000),
  });
}

export function deleteTokenCookieOnServer(
  store: ServerCookieStore,
  cookie: TokenCookie,
): void {
  store.delete({ name: cookie.name, ...flags(cookie) });
}

/** After a server-side refresh: the new access token and the session flag. */
export function setServerAccessToken(
  store: ServerCookieStore,
  accessToken: string,
) {
  setTokenCookieOnServer(store, ACCESS_TOKEN_COOKIE, accessToken);
  setTokenCookieOnServer(store, SESSION_FLAG_COOKIE, "true");
}

/** A failed or impossible refresh: access, refresh and the session flag. */
export function clearServerSession(store: ServerCookieStore) {
  deleteTokenCookieOnServer(store, ACCESS_TOKEN_COOKIE);
  deleteTokenCookieOnServer(store, REFRESH_TOKEN_COOKIE);
  deleteTokenCookieOnServer(store, SESSION_FLAG_COOKIE);
}
