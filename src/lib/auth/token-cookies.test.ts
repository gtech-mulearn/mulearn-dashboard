import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// js-cookie writes to document.cookie, which never echoes attributes back, so
// the client helpers are pinned by the exact arguments they hand js-cookie.
const jsCookie = vi.hoisted(() => ({
  set: vi.fn(),
  remove: vi.fn(),
  get: vi.fn(),
}));
vi.mock("js-cookie", () => ({ default: jsCookie }));

const NOW = new Date("2026-11-29T10:00:00.000Z");
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

type TokenCookies = typeof import("./token-cookies");

async function load(nodeEnv: string): Promise<TokenCookies> {
  vi.stubEnv("NODE_ENV", nodeEnv);
  vi.resetModules();
  return import("./token-cookies");
}

function fakeServerStore() {
  return { set: vi.fn(), delete: vi.fn() };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("token cookie options", () => {
  it("defines one options object per cookie with today's names and lifetimes", async () => {
    const tc = await load("development");

    expect(tc.ACCESS_TOKEN_COOKIE).toEqual({
      name: "accessToken",
      maxAgeSeconds: 15 * 60,
      httpOnly: false,
      sameSite: "lax",
      secure: false,
      path: "/",
    });
    expect(tc.REFRESH_TOKEN_COOKIE).toEqual({
      name: "refreshToken",
      maxAgeSeconds: 7 * 24 * 60 * 60,
      httpOnly: false,
      sameSite: "lax",
      secure: false,
      path: "/",
    });
    expect(tc.SESSION_FLAG_COOKIE).toEqual({
      name: "isAuthenticated",
      maxAgeSeconds: 24 * 60 * 60,
      httpOnly: false,
      sameSite: "lax",
      secure: false,
      path: "/",
    });
    expect(tc.TEMP_TOKEN_COOKIE).toEqual({
      name: "tempToken",
      maxAgeSeconds: 15 * 60,
      httpOnly: false,
      sameSite: "lax",
      secure: false,
      path: "/",
    });
  });

  it("marks every cookie secure in production", async () => {
    const tc = await load("production");
    for (const cookie of [
      tc.ACCESS_TOKEN_COOKIE,
      tc.REFRESH_TOKEN_COOKIE,
      tc.SESSION_FLAG_COOKIE,
      tc.TEMP_TOKEN_COOKIE,
    ]) {
      expect(cookie.secure).toBe(true);
      // "lax", never "strict": OAuth returns (Discord connect) are cross-site
      // top-level navigations and must still carry the session.
      expect(cookie.sameSite).toBe("lax");
    }
  });
});

describe("client helpers (js-cookie)", () => {
  it("sets the access cookie readable, lax, for 15 minutes", async () => {
    const tc = await load("production");
    tc.setTokenCookie(tc.ACCESS_TOKEN_COOKIE, "access");

    expect(jsCookie.set).toHaveBeenCalledTimes(1);
    const [name, value, options] = jsCookie.set.mock.calls[0];
    expect(name).toBe("accessToken");
    expect(value).toBe("access");
    // js-cookie takes `expires` in days; it must land exactly 15 minutes out.
    expect(options).toEqual({
      secure: true,
      sameSite: "lax",
      path: "/",
      expires: 15 / (24 * 60),
    });
    expect(options).not.toHaveProperty("httpOnly");
  });

  it("sets the refresh cookie for 7 days and the session flag for 1 day", async () => {
    const tc = await load("development");
    tc.setTokenCookie(tc.REFRESH_TOKEN_COOKIE, "refresh");
    tc.setTokenCookie(tc.SESSION_FLAG_COOKIE, "true");
    tc.setTokenCookie(tc.TEMP_TOKEN_COOKIE, "temp");

    expect(jsCookie.set.mock.calls).toEqual([
      [
        "refreshToken",
        "refresh",
        { secure: false, sameSite: "lax", path: "/", expires: 7 },
      ],
      [
        "isAuthenticated",
        "true",
        { secure: false, sameSite: "lax", path: "/", expires: 1 },
      ],
      [
        "tempToken",
        "temp",
        { secure: false, sameSite: "lax", path: "/", expires: 15 / (24 * 60) },
      ],
    ]);
  });

  it("removes a cookie on the same path and flags it was set with", async () => {
    const tc = await load("production");
    tc.removeTokenCookie(tc.REFRESH_TOKEN_COOKIE);

    expect(jsCookie.remove).toHaveBeenCalledWith("refreshToken", {
      secure: true,
      sameSite: "lax",
      path: "/",
    });
  });

  it("reads a cookie by its name", async () => {
    const tc = await load("development");
    jsCookie.get.mockReturnValue("abc");

    expect(tc.getTokenCookie(tc.ACCESS_TOKEN_COOKIE)).toBe("abc");
    expect(jsCookie.get).toHaveBeenCalledWith("accessToken");
  });
});

describe("server helpers (cookies())", () => {
  it("sets the access cookie readable, lax, expiring in 15 minutes", async () => {
    const tc = await load("production");
    const store = fakeServerStore();
    tc.setTokenCookieOnServer(store, tc.ACCESS_TOKEN_COOKIE, "access");

    expect(store.set).toHaveBeenCalledWith("accessToken", "access", {
      httpOnly: false,
      secure: true,
      sameSite: "lax",
      path: "/",
      expires: new Date(NOW.getTime() + 15 * MINUTE),
    });
  });

  it("sets the session flag expiring in 1 day", async () => {
    const tc = await load("development");
    const store = fakeServerStore();
    tc.setTokenCookieOnServer(store, tc.SESSION_FLAG_COOKIE, "true");

    expect(store.set).toHaveBeenCalledWith("isAuthenticated", "true", {
      httpOnly: false,
      secure: false,
      sameSite: "lax",
      path: "/",
      expires: new Date(NOW.getTime() + DAY),
    });
  });

  it("deletes a cookie on the same path and flags it was set with", async () => {
    const tc = await load("production");
    const store = fakeServerStore();
    tc.deleteTokenCookieOnServer(store, tc.ACCESS_TOKEN_COOKIE);

    expect(store.delete).toHaveBeenCalledWith({
      name: "accessToken",
      secure: true,
      sameSite: "lax",
      path: "/",
    });
  });
});

describe("every path produces the same options", () => {
  it.each([
    "ACCESS_TOKEN_COOKIE",
    "REFRESH_TOKEN_COOKIE",
    "SESSION_FLAG_COOKIE",
    "TEMP_TOKEN_COOKIE",
  ] as const)("%s: client and server agree on flags and expiry", async (key) => {
    const tc = await load("production");
    const cookie = tc[key];
    const store = fakeServerStore();

    tc.setTokenCookie(cookie, "v");
    tc.setTokenCookieOnServer(store, cookie, "v");

    const clientOptions = jsCookie.set.mock.calls[0][2];
    const serverOptions = store.set.mock.calls[0][2];

    expect(serverOptions.secure).toBe(clientOptions.secure);
    expect(serverOptions.sameSite).toBe(clientOptions.sameSite);
    expect(serverOptions.path).toBe(clientOptions.path);
    expect(serverOptions.httpOnly).toBe(false);
    // js-cookie turns `expires` (days) into now + days; both must be the same instant.
    expect(serverOptions.expires.getTime()).toBe(
      NOW.getTime() + clientOptions.expires * DAY,
    );
  });
});

describe("session helpers", () => {
  it("setClientSession sets access, refresh and the session flag", async () => {
    const tc = await load("development");
    tc.setClientSession("a", "r");

    expect(
      jsCookie.set.mock.calls.map(([name, value]) => [name, value]),
    ).toEqual([
      ["accessToken", "a"],
      ["refreshToken", "r"],
      ["isAuthenticated", "true"],
    ]);
  });

  it("clearClientSession removes all four cookies", async () => {
    const tc = await load("development");
    tc.clearClientSession();

    expect(jsCookie.remove.mock.calls.map(([name]) => name)).toEqual([
      "accessToken",
      "refreshToken",
      "isAuthenticated",
      "tempToken",
    ]);
  });

  it("setServerAccessToken sets the access cookie and the session flag", async () => {
    const tc = await load("development");
    const store = fakeServerStore();
    tc.setServerAccessToken(store, "fresh");

    expect(store.set.mock.calls.map(([name, value]) => [name, value])).toEqual([
      ["accessToken", "fresh"],
      ["isAuthenticated", "true"],
    ]);
    expect(store.set.mock.calls[0][2].expires).toEqual(
      new Date(NOW.getTime() + 15 * MINUTE),
    );
  });

  it("clearServerSession deletes access, refresh and the session flag", async () => {
    const tc = await load("development");
    const store = fakeServerStore();
    tc.clearServerSession(store);

    expect(store.delete.mock.calls.map(([options]) => options.name)).toEqual([
      "accessToken",
      "refreshToken",
      "isAuthenticated",
    ]);
  });
});
