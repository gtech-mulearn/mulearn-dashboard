import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The real gateway runs; only fetch, the token and the mismatch logger are
// stubbed.
const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  logSchemaMismatch: vi.fn(),
}));
vi.mock("@/api/errors", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/errors")>()),
  logSchemaMismatch: mocks.logSchemaMismatch,
}));
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return {
    ...actual,
    authStore: { ...actual.authStore, getAccessToken: () => "access-1" },
  };
});

import { connectDiscord, startDiscordConnect } from "./connect.api";

const BASE = "http://localhost:8000";
const AUTHORIZE =
  "https://discord.com/oauth2/authorize?client_id=1&redirect_uri=x&response_type=code&scope=identify+guilds.join&state=s.ig";

function respondWith(response: unknown) {
  mocks.fetch.mockResolvedValueOnce(
    new Response(
      JSON.stringify({
        hasError: false,
        statusCode: 200,
        message: { general: [] },
        response,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ),
  );
}

function lastCall(): { url: string; init: RequestInit } {
  const [url, init] = mocks.fetch.mock.calls.at(-1) as [string, RequestInit];
  return { url, init };
}

// Routes of mulearn-rs crates/accounts/src/discord.rs.
describe("Discord connect API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mocks.fetch);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("asks the backend for the authorize URL with the login", async () => {
    respondWith({ url: AUTHORIZE });
    await expect(startDiscordConnect()).resolves.toBe(AUTHORIZE);
    expect(lastCall().url).toBe(
      `${BASE}/api/v1/register/connect-discord/start/`,
    );
    expect(lastCall().init.method).toBe("GET");
    expect(
      (lastCall().init.headers as Record<string, string>).Authorization,
    ).toBe("Bearer access-1");
  });

  it.each([
    ["an http URL", "http://discord.com/oauth2/authorize"],
    ["another host", "https://evil.example/oauth2/authorize"],
    ["a look-alike host", "https://discord.com.evil.example/x"],
    ["a script URL", "javascript:alert(1)"],
  ])("refuses %s, so the browser is never sent there", async (_, url) => {
    respondWith({ url });
    await expect(startDiscordConnect()).rejects.toThrow();
  });

  it("sends the code and the state back, URI-encoded", async () => {
    respondWith(null);
    await connectDiscord("a b&c", "p.q/r+s=");
    expect(lastCall().url).toBe(
      `${BASE}/api/v1/register/connect-discord/?code=a%20b%26c&state=p.q%2Fr%2Bs%3D`,
    );
  });
});
