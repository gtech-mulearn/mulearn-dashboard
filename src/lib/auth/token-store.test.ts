import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Pins what sign-in and sign-out hand js-cookie. document.cookie never echoes
// attributes back, so the arguments are the only place they can be checked.
const jsCookie = vi.hoisted(() => ({
  set: vi.fn(),
  remove: vi.fn(),
  get: vi.fn(),
}));
vi.mock("js-cookie", () => ({ default: jsCookie }));

async function loadStore(nodeEnv = "production") {
  vi.stubEnv("NODE_ENV", nodeEnv);
  vi.resetModules();
  return (await import("./token-store")).authStore;
}

const lax = { secure: true, sameSite: "lax", path: "/" };

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("authStore cookies", () => {
  it("sign-in sets access (15 min), refresh (7 days) and the session flag (1 day)", async () => {
    const authStore = await loadStore();
    await authStore.setTokens("access", "refresh");

    expect(jsCookie.set.mock.calls).toEqual([
      ["accessToken", "access", { ...lax, expires: 15 / (24 * 60) }],
      ["refreshToken", "refresh", { ...lax, expires: 7 }],
      ["isAuthenticated", "true", { ...lax, expires: 1 }],
    ]);
  });

  it("drops the secure flag outside production", async () => {
    const authStore = await loadStore("development");
    await authStore.setTokens("access", "refresh");

    for (const [, , options] of jsCookie.set.mock.calls) {
      expect(options.secure).toBe(false);
    }
  });

  it("sets the temp token for 15 minutes", async () => {
    const authStore = await loadStore();
    await authStore.setTempToken("temp");

    expect(jsCookie.set).toHaveBeenCalledWith("tempToken", "temp", {
      ...lax,
      expires: 15 / (24 * 60),
    });
  });

  it("sign-out removes every auth cookie on path /", async () => {
    const authStore = await loadStore();
    authStore.clearTokens();

    expect(jsCookie.remove.mock.calls).toEqual([
      ["accessToken", lax],
      ["refreshToken", lax],
      ["isAuthenticated", lax],
      ["tempToken", lax],
    ]);
  });

  it("clearTempToken removes only the temp token", async () => {
    const authStore = await loadStore();
    await authStore.clearTempToken();

    expect(jsCookie.remove.mock.calls).toEqual([["tempToken", lax]]);
  });

  it("reads tokens by their cookie names", async () => {
    const authStore = await loadStore();
    jsCookie.get.mockImplementation((name: string) => `${name}-value`);

    expect(authStore.getAccessToken()).toBe("accessToken-value");
    expect(authStore.getRefreshToken()).toBe("refreshToken-value");
    expect(authStore.getTempToken()).toBe("tempToken-value");
    jsCookie.get.mockReturnValue("true");
    expect(authStore.isAuthenticated()).toBe(true);
  });
});
