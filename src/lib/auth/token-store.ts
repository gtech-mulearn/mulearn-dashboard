import {
  ACCESS_TOKEN_COOKIE,
  clearClientSession,
  getTokenCookie,
  REFRESH_TOKEN_COOKIE,
  removeTokenCookie,
  SESSION_FLAG_COOKIE,
  setClientSession,
  setTokenCookie,
  TEMP_TOKEN_COOKIE,
} from "./token-cookies";

// Cookie names, lifetimes and flags live in ./token-cookies (ADR-008), shared
// with the server-side refresh and logout routes.

export const authStore = {
  setTokens: (accessToken: string, refreshToken: string) => {
    setClientSession(accessToken, refreshToken);
  },

  setTempToken: async (tempToken: string) => {
    setTokenCookie(TEMP_TOKEN_COOKIE, tempToken);
  },

  /** Access token for the Authorization header. undefined when logged out. */
  getAccessToken: () => getTokenCookie(ACCESS_TOKEN_COOKIE),

  /** Refresh token used by the client-side refresh flow. */
  getRefreshToken: () => getTokenCookie(REFRESH_TOKEN_COOKIE),

  getTempToken: () => getTokenCookie(TEMP_TOKEN_COOKIE),

  /**
   * Client-readable session flag. Stays set across short-lived access-token
   * expiry so guards can tell "the user has a session" and let the client
   * refresh flow run.
   */
  isAuthenticated: () => getTokenCookie(SESSION_FLAG_COOKIE) === "true",

  clearTokens: () => {
    clearClientSession();
  },

  clearTempToken: async () => {
    removeTokenCookie(TEMP_TOKEN_COOKIE);
  },
};
