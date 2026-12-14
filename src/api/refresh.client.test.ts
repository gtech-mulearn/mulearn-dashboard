import Cookies from "js-cookie";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REFRESH_TIMEOUT_MS } from "./refresh-outcome";

// jsdom has neither Web Locks nor BroadcastChannel, so these small fakes stand in for them.
// Each "tab" is a fresh copy of the modules (vi.resetModules), sharing the cookies, the lock
// manager, the channels and localStorage, as real tabs of one site do. localStorage is a fake
// too: Node 25+ has a global localStorage of its own, which hides jsdom's.

type LockCallback<T> = (lock: { name: string } | null) => T;

class FakeLocks {
  private tails = new Map<string, Promise<unknown>>();
  /** Holders and waiters per lock, so ifAvailable can tell a free lock from a taken one. */
  private queued = new Map<string, number>();
  request<T>(
    name: string,
    ...args: [LockCallback<T>] | [{ ifAvailable?: boolean }, LockCallback<T>]
  ): Promise<T> {
    const [options, callback] = args.length === 1 ? [{}, args[0]] : args;
    const queued = this.queued.get(name) ?? 0;
    if (options.ifAvailable && queued > 0) {
      return (async () => await callback(null))();
    }
    this.queued.set(name, queued + 1);
    const previous = this.tails.get(name) ?? Promise.resolve();
    const run = (async () => {
      await previous;
      try {
        return await callback({ name });
      } finally {
        this.queued.set(name, (this.queued.get(name) ?? 1) - 1);
      }
    })();
    this.tails.set(
      name,
      run.catch(() => undefined),
    );
    return run;
  }
}

class FakeStorage {
  private items = new Map<string, string>();
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.items.set(key, String(value));
  }
  removeItem(key: string) {
    this.items.delete(key);
  }
}

const openChannels = new Set<FakeBroadcastChannel>();
class FakeBroadcastChannel {
  onmessage: ((event: MessageEvent) => void) | null = null;
  constructor(readonly name: string) {
    openChannels.add(this);
  }
  postMessage(data: unknown) {
    for (const channel of openChannels) {
      if (channel !== this && channel.name === this.name) {
        queueMicrotask(() => channel.onmessage?.({ data } as MessageEvent));
      }
    }
  }
  close() {
    openChannels.delete(this);
  }
}

type Tab = {
  refresh: typeof import("./refresh.client");
  channel: typeof import("@/lib/auth/auth-channel");
};

async function openTab(): Promise<Tab> {
  vi.resetModules();
  const refresh = await import("./refresh.client");
  const channel = await import("@/lib/auth/auth-channel");
  return { refresh, channel };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function tokenResponse(token: string, refreshToken = "refresh-token") {
  return json(200, {
    hasError: false,
    statusCode: 200,
    message: { general: [] },
    response: { accessToken: token, refreshToken },
  });
}

/** How the authserver refuses a refresh token: HTTP 400 with the failure envelope. */
function refusal(message = "Refresh token has expired. Please log in again.") {
  return json(400, {
    hasError: true,
    statusCode: 400,
    message: { general: [message] },
    response: {},
  });
}

/** A response that arrives after `ms`, whether or not the request was cut off before. */
function answeredAfter(ms: number, response: () => Response) {
  return new Promise<Response>((resolve) =>
    setTimeout(() => resolve(response()), ms),
  );
}

/** A request that never answers, but fails as a real fetch does when it is cut off. */
function hangingUntilAborted(_url: string, init: RequestInit) {
  return new Promise<Response>((_resolve, reject) => {
    init.signal?.addEventListener("abort", () =>
      reject(new DOMException("The operation was aborted.", "AbortError")),
    );
  });
}

function signedOutListeners(...tabs: Tab[]) {
  return tabs.map((tab) => {
    const signedOut = vi.fn();
    tab.channel.listenForSignOut(signedOut);
    return signedOut;
  });
}

let fetchMock: ReturnType<typeof vi.fn>;
let storage: FakeStorage;

beforeEach(() => {
  storage = new FakeStorage();
  vi.stubGlobal("localStorage", storage);
  Cookies.set("accessToken", "expired-token");
  Cookies.set("refreshToken", "refresh-token");
  fetchMock = vi.fn(async () => tokenResponse("fresh-token"));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel);
  Object.defineProperty(navigator, "locks", {
    value: new FakeLocks(),
    configurable: true,
  });
});

afterEach(() => {
  for (const name of ["accessToken", "refreshToken", "isAuthenticated"])
    Cookies.remove(name);
  for (const channel of [...openChannels]) channel.close();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "locks");
});

describe("refreshAccessToken across tabs", () => {
  it("makes one network call when two tabs refresh at once", async () => {
    const first = await openTab();
    const second = await openTab();

    const tokens = await Promise.all([
      first.refresh.refreshAccessToken("expired-token"),
      second.refresh.refreshAccessToken("expired-token"),
    ]);

    expect(tokens).toEqual(["fresh-token", "fresh-token"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(Cookies.get("accessToken")).toBe("fresh-token");
  });

  it("uses a token another tab stored after the request was sent, without calling", async () => {
    const tab = await openTab();
    // The request went out with the expired token; another tab refreshed before its 401 came back.
    Cookies.set("accessToken", "fresh-token");

    const token = await tab.refresh.refreshAccessToken("expired-token");

    expect(token).toBe("fresh-token");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses a token another tab stored after the request was sent, without Web Locks too", async () => {
    Reflect.deleteProperty(navigator, "locks");
    const tab = await openTab();
    Cookies.set("accessToken", "fresh-token");

    const token = await tab.refresh.refreshAccessToken("expired-token");

    expect(token).toBe("fresh-token");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("still shares one call between concurrent refreshes in one tab", async () => {
    const tab = await openTab();

    await Promise.all([
      tab.refresh.refreshAccessToken("expired-token"),
      tab.refresh.refreshAccessToken("expired-token"),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("tells the other tabs after a refresh", async () => {
    const first = await openTab();
    const second = await openTab();
    const heard = vi.fn();
    const channel = new BroadcastChannel(second.channel.AUTH_CHANNEL);
    channel.onmessage = (event) => heard(event.data.type);

    await first.refresh.refreshAccessToken("expired-token");
    await settle();

    expect(heard).toHaveBeenCalledWith("refreshed");
  });

  it("stores the refresh token the backend sends back", async () => {
    fetchMock.mockResolvedValue(tokenResponse("fresh-token", "next-refresh"));
    const tab = await openTab();

    await tab.refresh.refreshAccessToken("expired-token");

    expect(Cookies.get("refreshToken")).toBe("next-refresh");
  });
});

describe("refreshAccessToken when the backend refuses the refresh token", () => {
  it.each([
    ["400", refusal],
    ["401", () => json(401, { hasError: true, statusCode: 1000, message: {} })],
    ["403", () => json(403, { hasError: true, statusCode: 403, message: {} })],
  ])("signs out every tab on a %s with the failure envelope", async (_status, response) => {
    fetchMock.mockResolvedValue(response());
    const first = await openTab();
    const second = await openTab();
    const [firstSignedOut, secondSignedOut] = signedOutListeners(first, second);

    const token = await first.refresh.refreshAccessToken("expired-token");
    await settle();

    expect(token).toBeNull();
    expect(Cookies.get("refreshToken")).toBeUndefined();
    expect(Cookies.get("accessToken")).toBeUndefined();
    expect(secondSignedOut).toHaveBeenCalledTimes(1);
    // The tab whose refresh was refused signs itself out through the API client.
    expect(firstSignedOut).not.toHaveBeenCalled();
  });

  it("makes one call when the refresh is refused and another tab is waiting", async () => {
    fetchMock.mockImplementation(async () => refusal());
    const first = await openTab();
    const second = await openTab();

    const tokens = await Promise.all([
      first.refresh.refreshAccessToken("expired-token"),
      second.refresh.refreshAccessToken("expired-token"),
    ]);

    expect(tokens).toEqual([null, null]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(Cookies.get("refreshToken")).toBeUndefined();
  });

  it("doesn't call again when the session ended while this tab waited", async () => {
    fetchMock.mockImplementation(async () => {
      Cookies.remove("refreshToken"); // another tab signs out meanwhile
      return refusal();
    });
    const first = await openTab();
    const second = await openTab();

    const tokens = await Promise.all([
      first.refresh.refreshAccessToken("expired-token"),
      second.refresh.refreshAccessToken("expired-token"),
    ]);

    expect(tokens).toEqual([null, null]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("refreshAccessToken when the backend can't be reached", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  /** Starts a refresh and runs it through its one delayed retry. */
  async function throughRetry(tab: Tab, failedWith = "expired-token") {
    const refresh = tab.refresh.refreshAccessToken(failedWith);
    const settled = Promise.allSettled([refresh]);
    await vi.advanceTimersByTimeAsync(tab.refresh.REFRESH_RETRY_DELAY_MS);
    await settled;
    return refresh;
  }

  it.each([
    ["a network error", () => Promise.reject(new TypeError("Failed to fetch"))],
    [
      "a 503 with the failure envelope",
      async () =>
        json(503, {
          hasError: true,
          statusCode: 503,
          message: { general: ["Unable to verify session. Please try again."] },
        }),
    ],
    [
      "a 502 from the gateway",
      async () => new Response("<html>Bad Gateway</html>", { status: 502 }),
    ],
    ["a 504 from the gateway", async () => new Response(null, { status: 504 })],
    ["a 500", async () => json(500, { detail: "Server error" })],
    [
      "a 401 that isn't the backend's",
      async () => new Response(null, { status: 401 }),
    ],
    ["a success without a token", async () => json(200, { response: {} })],
  ])("keeps the session after %s twice and rejects with kind unavailable", async (_case, response) => {
    fetchMock.mockImplementation(response);
    const first = await openTab();
    const second = await openTab();
    const [, secondSignedOut] = signedOutListeners(first, second);

    const refresh = throughRetry(first);

    await expect(refresh).rejects.toMatchObject({
      status: 503,
      kind: "unavailable",
      endpoint: "/api/v1/auth/get-access-token/",
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(Cookies.get("refreshToken")).toBe("refresh-token");
    expect(Cookies.get("accessToken")).toBe("expired-token");
    expect(secondSignedOut).not.toHaveBeenCalled();
  });

  it("keeps the session without Web Locks too", async () => {
    Reflect.deleteProperty(navigator, "locks");
    fetchMock.mockResolvedValue(new Response(null, { status: 503 }));
    const tab = await openTab();

    await expect(throughRetry(tab)).rejects.toMatchObject({
      kind: "unavailable",
    });
    expect(Cookies.get("refreshToken")).toBe("refresh-token");
  });

  it("keeps the request id of a failed refresh", async () => {
    // A new response per call: a body can be read only once.
    fetchMock.mockImplementation(async () =>
      json(503, { hasError: true, statusCode: 503, requestId: "req_0193ab" }),
    );
    const tab = await openTab();

    await expect(throughRetry(tab)).rejects.toMatchObject({
      requestId: "req_0193ab",
    });
  });

  it("tries once more after a short wait, and uses the token that brings", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(tokenResponse("fresh-token"));
    const tab = await openTab();

    const refresh = tab.refresh.refreshAccessToken("expired-token");
    await vi.advanceTimersByTimeAsync(tab.refresh.REFRESH_RETRY_DELAY_MS - 1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);

    await expect(refresh).resolves.toBe("fresh-token");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(Cookies.get("accessToken")).toBe("fresh-token");
  });

  it("tries only once more, not in a loop", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 503 }));
    const tab = await openTab();

    const refresh = tab.refresh.refreshAccessToken("expired-token");
    const settled = Promise.allSettled([refresh]);
    await vi.advanceTimersByTimeAsync(60_000);

    expect(await settled).toMatchObject([
      { status: "rejected", reason: { kind: "unavailable" } },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("doesn't try again after a 429, and keeps the wait it asked for", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ detail: "Throttled" }), {
        status: 429,
        headers: { "Retry-After": "7" },
      }),
    );
    const tab = await openTab();

    await expect(
      tab.refresh.refreshAccessToken("expired-token"),
    ).rejects.toMatchObject({
      status: 429,
      kind: "rate_limited",
      retryAfter: 7,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(Cookies.get("refreshToken")).toBe("refresh-token");
  });

  it("uses a token another tab stored during the wait, without trying again", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));
    const tab = await openTab();

    const refresh = tab.refresh.refreshAccessToken("expired-token");
    await vi.advanceTimersByTimeAsync(0);
    Cookies.set("accessToken", "other-tab-token");
    await vi.advanceTimersByTimeAsync(tab.refresh.REFRESH_RETRY_DELAY_MS);

    await expect(refresh).resolves.toBe("other-tab-token");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("refreshes again on the next expired request", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(tokenResponse("fresh-token"));
    const tab = await openTab();

    await expect(throughRetry(tab)).rejects.toMatchObject({
      kind: "unavailable",
    });
    await expect(tab.refresh.refreshAccessToken("expired-token")).resolves.toBe(
      "fresh-token",
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("goes through the API client without signing the tab out", async () => {
    fetchMock
      .mockResolvedValueOnce(
        json(401, {
          hasError: true,
          statusCode: 1000,
          message: { general: ["Token Expired or Invalid"] },
        }),
      )
      .mockResolvedValue(new Response(null, { status: 503 }));
    vi.resetModules();
    const { apiClient } = await import("./client");

    const request = apiClient.get("/api/v1/dashboard/user/info/");
    const settled = Promise.allSettled([request]);
    await vi.advanceTimersByTimeAsync(2_000);
    await settled;

    await expect(request).rejects.toMatchObject({
      status: 503,
      kind: "unavailable",
    });
    expect(Cookies.get("refreshToken")).toBe("refresh-token");
    expect(Cookies.get("accessToken")).toBe("expired-token");
  });
});

describe("refreshAccessToken across tabs, when a refresh is slow or overtaken", () => {
  it("cuts off a refresh that hangs, keeps the session and releases the lock", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    fetchMock.mockImplementation(hangingUntilAborted);
    const tab = await openTab();

    const refresh = tab.refresh.refreshAccessToken("expired-token");
    const settled = Promise.allSettled([refresh]);
    // Both attempts hang until they are cut off.
    await vi.advanceTimersByTimeAsync(
      2 * REFRESH_TIMEOUT_MS + tab.refresh.REFRESH_RETRY_DELAY_MS,
    );

    for (const [, init] of fetchMock.mock.calls as [string, RequestInit][]) {
      expect(init.signal?.aborted).toBe(true);
    }
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(await settled).toMatchObject([
      { status: "rejected", reason: { kind: "unavailable" } },
    ]);
    expect(Cookies.get("refreshToken")).toBe("refresh-token");
    // The lock is free: the next refresh goes ahead.
    fetchMock.mockImplementation(async () => tokenResponse("fresh-token"));
    await expect(tab.refresh.refreshAccessToken("expired-token")).resolves.toBe(
      "fresh-token",
    );
  });

  it("never sends the refresh token while another tab's request with it is out", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    fetchMock.mockImplementationOnce(() =>
      answeredAfter(10_000, () => tokenResponse("fresh-token")),
    );
    const first = await openTab();
    const second = await openTab();

    const tokens = Promise.all([
      first.refresh.refreshAccessToken("expired-token"),
      second.refresh.refreshAccessToken("expired-token"),
    ]);
    await vi.advanceTimersByTimeAsync(10_000);

    await expect(tokens).resolves.toEqual(["fresh-token", "fresh-token"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("never sends a refresh token again that a tab it waited for couldn't refresh", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    fetchMock.mockImplementation(hangingUntilAborted);
    const first = await openTab();
    const second = await openTab();
    const [, secondSignedOut] = signedOutListeners(first, second);

    const both = Promise.allSettled([
      first.refresh.refreshAccessToken("expired-token"),
      second.refresh.refreshAccessToken("expired-token"),
    ]);
    await vi.advanceTimersByTimeAsync(
      2 * REFRESH_TIMEOUT_MS + first.refresh.REFRESH_RETRY_DELAY_MS,
    );

    // Both calls are the first tab's, its attempt and its one retry. The second tab waited behind
    // them, so it doesn't send the token again.
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(await both).toMatchObject([
      { status: "rejected", reason: { kind: "unavailable" } },
      { status: "rejected", reason: { kind: "unavailable" } },
    ]);
    expect(Cookies.get("refreshToken")).toBe("refresh-token");
    expect(secondSignedOut).not.toHaveBeenCalled();
  });

  it("passes a 429 on to a tab waiting behind it, with the wait it asked for", async () => {
    fetchMock.mockImplementation(
      async () =>
        new Response(JSON.stringify({ detail: "Throttled" }), {
          status: 429,
          headers: { "Retry-After": "7" },
        }),
    );
    const first = await openTab();
    const second = await openTab();

    const both = await Promise.allSettled([
      first.refresh.refreshAccessToken("expired-token"),
      second.refresh.refreshAccessToken("expired-token"),
    ]);

    const rateLimited = { status: 429, kind: "rate_limited", retryAfter: 7 };
    expect(both).toMatchObject([
      { status: "rejected", reason: rateLimited },
      { status: "rejected", reason: rateLimited },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("doesn't take a failure left before it started waiting for the other tab's", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const first = await openTab();
    const second = await openTab();
    // An old 429, and a tab that can't leave its own failure (storage full).
    storage.setItem(
      first.refresh.REFRESH_FAILURE_KEY,
      JSON.stringify({
        settledAt: Date.now() - 60_000,
        rateLimited: true,
        retryAfter: 120,
      }),
    );
    vi.spyOn(storage, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    fetchMock.mockImplementation(
      async () => new Response(null, { status: 503 }),
    );

    const both = Promise.allSettled([
      first.refresh.refreshAccessToken("expired-token"),
      second.refresh.refreshAccessToken("expired-token"),
    ]);
    await vi.advanceTimersByTimeAsync(first.refresh.REFRESH_RETRY_DELAY_MS);

    expect(await both).toMatchObject([
      { status: "rejected", reason: { status: 503, kind: "unavailable" } },
      { status: "rejected", reason: { status: 503, kind: "unavailable" } },
    ]);
  });

  it("ignores a refusal that arrives after the time limit, once another tab has refreshed", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    // The first tab's request is answered only long after the limit, with a refusal; its retry hangs.
    fetchMock
      .mockImplementationOnce(() => answeredAfter(40_000, () => refusal()))
      .mockImplementationOnce(hangingUntilAborted);
    const first = await openTab();
    const second = await openTab();
    const [, secondSignedOut] = signedOutListeners(first, second);

    const firstToken = Promise.allSettled([
      first.refresh.refreshAccessToken("expired-token"),
    ]);
    await vi.advanceTimersByTimeAsync(
      2 * REFRESH_TIMEOUT_MS + first.refresh.REFRESH_RETRY_DELAY_MS,
    );
    // Later, another expired request in the second tab refreshes successfully.
    await expect(
      second.refresh.refreshAccessToken("expired-token"),
    ).resolves.toBe("fresh-token");
    // The first tab's refusal comes in now.
    await vi.advanceTimersByTimeAsync(10_000);
    vi.useRealTimers();
    await settle();

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(Cookies.get("accessToken")).toBe("fresh-token");
    expect(Cookies.get("refreshToken")).toBe("refresh-token");
    expect(secondSignedOut).not.toHaveBeenCalled();
    expect(await firstToken).toMatchObject([
      { status: "rejected", reason: { kind: "unavailable" } },
    ]);
  });

  it("doesn't end a session that started while the refresh was out", async () => {
    fetchMock.mockImplementationOnce(async () => {
      // Another tab signs in again while this request is out.
      Cookies.set("accessToken", "new-session-token");
      Cookies.set("refreshToken", "new-refresh-token");
      return refusal("Token has been invalidated. Please log in again.");
    });
    const first = await openTab();
    const second = await openTab();
    const [, secondSignedOut] = signedOutListeners(first, second);

    const token = await first.refresh.refreshAccessToken("expired-token");
    await settle();

    expect(token).toBe("new-session-token");
    expect(Cookies.get("accessToken")).toBe("new-session-token");
    expect(Cookies.get("refreshToken")).toBe("new-refresh-token");
    expect(secondSignedOut).not.toHaveBeenCalled();
  });

  it("doesn't overwrite a session that started while the refresh was out", async () => {
    fetchMock.mockImplementationOnce(async () => {
      Cookies.set("accessToken", "new-session-token");
      Cookies.set("refreshToken", "new-refresh-token");
      return tokenResponse("old-session-token");
    });
    const tab = await openTab();

    const token = await tab.refresh.refreshAccessToken("expired-token");

    expect(token).toBe("new-session-token");
    expect(Cookies.get("accessToken")).toBe("new-session-token");
    expect(Cookies.get("refreshToken")).toBe("new-refresh-token");
  });

  it("asks for a retry when the new session has no access token yet", async () => {
    fetchMock.mockImplementationOnce(async () => {
      Cookies.remove("accessToken");
      Cookies.set("refreshToken", "new-refresh-token");
      return refusal();
    });
    const tab = await openTab();

    await expect(
      tab.refresh.refreshAccessToken("expired-token"),
    ).rejects.toMatchObject({ kind: "unavailable" });
    expect(Cookies.get("refreshToken")).toBe("new-refresh-token");
  });
});

describe("refreshAccessToken without Web Locks", () => {
  beforeEach(() => {
    Reflect.deleteProperty(navigator, "locks");
  });

  it("behaves as today: one call per tab, shared inside a tab, no message", async () => {
    const first = await openTab();
    const second = await openTab();
    const heard = vi.fn();
    const channel = new BroadcastChannel(first.channel.AUTH_CHANNEL);
    channel.onmessage = heard;

    const tokens = await Promise.all([
      first.refresh.refreshAccessToken("expired-token"),
      first.refresh.refreshAccessToken("expired-token"),
      second.refresh.refreshAccessToken("expired-token"),
    ]);
    await settle();

    expect(tokens).toEqual(["fresh-token", "fresh-token", "fresh-token"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(heard).not.toHaveBeenCalled();
  });
});

describe("announceSignedOut", () => {
  it("signs out the other tabs, not the one that signed out", async () => {
    const first = await openTab();
    const second = await openTab();
    const firstSignedOut = vi.fn();
    const secondSignedOut = vi.fn();
    first.channel.listenForSignOut(firstSignedOut);
    second.channel.listenForSignOut(secondSignedOut);

    first.channel.announceSignedOut();
    await settle();

    expect(secondSignedOut).toHaveBeenCalledTimes(1);
    expect(firstSignedOut).not.toHaveBeenCalled();
  });

  it("does nothing where BroadcastChannel doesn't exist", async () => {
    vi.stubGlobal("BroadcastChannel", undefined);
    const tab = await openTab();

    expect(() => tab.channel.announceSignedOut()).not.toThrow();
    expect(tab.channel.listenForSignOut(vi.fn())).toBeTypeOf("function");
  });
});

describe("goToSignIn", () => {
  // The handler listenForSignOut() runs by default, as Providers mounts it. jsdom can't navigate,
  // so the tab's location is a plain object that records where it was sent.
  function onPage(pathname: string) {
    const location = { pathname, href: `http://localhost:3000${pathname}` };
    vi.stubGlobal("location", location);
    return location;
  }

  it("stays put on a signed-out page, such as sign-in or register", async () => {
    const { channel } = await openTab();

    expect(channel.isSignedOutPage("/login")).toBe(true);
    expect(channel.isSignedOutPage("/register")).toBe(true);
    expect(channel.isSignedOutPage("/reset-password/abc")).toBe(true);
    expect(channel.isSignedOutPage("/")).toBe(true);
    expect(channel.isSignedOutPage("/dashboard")).toBe(false);
    expect(channel.isSignedOutPage("/onboarding/interests")).toBe(false);
  });

  it("clears this tab's tokens and goes to sign-in when another tab signs out", async () => {
    const location = onPage("/dashboard/events");
    const first = await openTab();
    const second = await openTab();
    second.channel.listenForSignOut();

    first.channel.announceSignedOut();
    await settle();

    expect(location.href).toBe("/login");
    expect(Cookies.get("accessToken")).toBeUndefined();
    expect(Cookies.get("refreshToken")).toBeUndefined();
    expect(Cookies.get("isAuthenticated")).toBeUndefined();
  });

  it("goes to sign-in when another tab's refresh is refused", async () => {
    fetchMock.mockResolvedValue(refusal());
    const location = onPage("/dashboard/profile");
    const first = await openTab();
    const second = await openTab();
    second.channel.listenForSignOut();

    await first.refresh.refreshAccessToken("expired-token");
    await settle();

    expect(location.href).toBe("/login");
  });

  it("clears the tokens but stays on a signed-out page", async () => {
    const location = onPage("/register");
    const first = await openTab();
    const second = await openTab();
    second.channel.listenForSignOut();

    first.channel.announceSignedOut();
    await settle();

    expect(location.href).toBe("http://localhost:3000/register");
    expect(Cookies.get("refreshToken")).toBeUndefined();
  });

  it("ignores another tab's refresh", async () => {
    const location = onPage("/dashboard");
    const first = await openTab();
    const second = await openTab();
    first.channel.listenForSignOut();

    await second.refresh.refreshAccessToken("expired-token"); // posts "refreshed"
    await settle();

    expect(location.href).toBe("http://localhost:3000/dashboard");
    expect(Cookies.get("accessToken")).toBe("fresh-token");
  });

  it("stops when the tab stops listening", async () => {
    const location = onPage("/dashboard");
    const first = await openTab();
    const second = await openTab();
    const stop = second.channel.listenForSignOut();

    stop();
    first.channel.announceSignedOut();
    await settle();

    expect(location.href).toBe("http://localhost:3000/dashboard");
    expect(Cookies.get("refreshToken")).toBe("refresh-token");
  });
});
