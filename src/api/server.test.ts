import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const cookieStore = {
  get: vi.fn(),
  set: vi.fn(),
  delete: vi.fn(),
};
vi.mock("next/headers", () => ({
  cookies: () => Promise.resolve(cookieStore),
}));

vi.mock("./base-url.server", () => ({
  getBaseUrl: () => "https://api.test",
}));

const refreshAccessTokenServer = vi.fn();
vi.mock("./refresh.server", () => ({
  refreshAccessTokenServer: (token: string) => refreshAccessTokenServer(token),
}));

const { publicServerClient, serverApiClient } = await import("./server");
const {
  MUTATION_TIMEOUT_MESSAGE,
  MUTATION_UNAVAILABLE_MESSAGE,
  TIMEOUT_MESSAGE,
  UNAVAILABLE_MESSAGE,
} = await import("./errors");

const NOW = new Date("2026-11-29T10:00:00.000Z");

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  cookieStore.get.mockImplementation((name: string) =>
    name === "refreshToken"
      ? { value: "refresh-token" }
      : { value: "stale-access" },
  );
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("serverApiClient — refresh after a 401", () => {
  it("throws the refresh's error, not a 401, when the refresh couldn't be done", async () => {
    fetchMock.mockResolvedValueOnce(json(401, {}));
    const { refreshUnavailable } = await import("./refresh-outcome");
    refreshAccessTokenServer.mockResolvedValue(refreshUnavailable("req_9"));

    await expect(serverApiClient.get("/api/v1/thing/")).rejects.toMatchObject({
      status: 503,
      kind: "unavailable",
      requestId: "req_9",
    });
    expect(cookieStore.set).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("throws the 401 when the backend refused the refresh token", async () => {
    fetchMock.mockResolvedValueOnce(json(401, {}));
    refreshAccessTokenServer.mockResolvedValue({ status: "refused" });

    await expect(serverApiClient.get("/api/v1/thing/")).rejects.toMatchObject({
      status: 401,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("re-sets the access cookie readable for 15 minutes, like sign-in", async () => {
    fetchMock
      .mockResolvedValueOnce(json(401, {}))
      .mockResolvedValueOnce(json(200, { response: { ok: true } }));
    refreshAccessTokenServer.mockResolvedValue({
      status: "ok",
      accessToken: "fresh-access",
    });

    const data = await serverApiClient.get("/api/v1/thing/");

    expect(data).toEqual({ ok: true });
    expect(cookieStore.set.mock.calls).toEqual([
      [
        "accessToken",
        "fresh-access",
        {
          httpOnly: false,
          secure: false,
          sameSite: "lax",
          path: "/",
          expires: new Date(NOW.getTime() + 15 * 60 * 1000),
        },
      ],
      [
        "isAuthenticated",
        "true",
        {
          httpOnly: false,
          secure: false,
          sameSite: "lax",
          path: "/",
          expires: new Date(NOW.getTime() + 24 * 60 * 60 * 1000),
        },
      ],
    ]);
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe(
      "Bearer fresh-access",
    );
  });

  it("treats a cookie store that refuses writes (Server Components) as a failed refresh", async () => {
    fetchMock.mockResolvedValueOnce(json(401, {}));
    refreshAccessTokenServer.mockResolvedValue({
      status: "ok",
      accessToken: "fresh-access",
    });
    cookieStore.set.mockImplementationOnce(() => {
      throw new Error("Cookies can only be modified in a Server Action");
    });

    await expect(serverApiClient.get("/api/v1/thing/")).rejects.toMatchObject({
      status: 401,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("builds the error from the retried request when the retry fails", async () => {
    fetchMock
      .mockResolvedValueOnce(
        json(401, {
          hasError: true,
          statusCode: 1000,
          code: "auth.token_expired",
          message: { general: ["Token Expired or Invalid"] },
          requestId: "req_first",
        }),
      )
      .mockResolvedValueOnce(
        json(404, {
          hasError: true,
          statusCode: 404,
          code: "events.not_found",
          message: { general: ["Event not found"] },
          requestId: "req_retry",
        }),
      );
    refreshAccessTokenServer.mockResolvedValue({
      status: "ok",
      accessToken: "fresh-access",
    });

    await expect(
      serverApiClient.get("/api/v1/events/42/"),
    ).rejects.toMatchObject({
      status: 404,
      statusCode: 404,
      code: "events.not_found",
      message: "Event not found",
      requestId: "req_retry",
      endpoint: "/api/v1/events/42/",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reads the retried response's headers, such as Retry-After on a 429", async () => {
    fetchMock.mockResolvedValueOnce(json(401, {})).mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: "Throttled" }), {
        status: 429,
        headers: { "Content-Type": "application/json", "Retry-After": "7" },
      }),
    );
    refreshAccessTokenServer.mockResolvedValue({
      status: "ok",
      accessToken: "fresh-access",
    });

    await expect(serverApiClient.get("/api/v1/thing/")).rejects.toMatchObject({
      status: 429,
      kind: "rate_limited",
      retryAfter: 7,
    });
  });
});

describe("serverApiClient — gateway errors", () => {
  // nginx's own pages, as backend issue 0033 makes them.
  const gateway = (status: 502 | 504) =>
    json(status, {
      hasError: true,
      statusCode: status,
      code: status === 504 ? "gateway_timeout" : "bad_gateway",
      message: { general: ["The server took too long to respond."] },
    });

  it.each([
    ["get", 504, "timeout", TIMEOUT_MESSAGE],
    ["post", 504, "timeout", MUTATION_TIMEOUT_MESSAGE],
    ["delete", 504, "timeout", MUTATION_TIMEOUT_MESSAGE],
    ["get", 502, "unavailable", UNAVAILABLE_MESSAGE],
    ["patch", 502, "unavailable", MUTATION_UNAVAILABLE_MESSAGE],
  ] as const)("a %s answered %i says what the method means", async (method, status, kind, message) => {
    fetchMock.mockResolvedValueOnce(gateway(status));
    const call =
      method === "get" || method === "delete"
        ? serverApiClient[method]("/api/v1/thing/")
        : serverApiClient[method]("/api/v1/thing/", {});
    await expect(call).rejects.toMatchObject({ status, kind, message });
  });

  it("words the retried request's 504 by its method too", async () => {
    fetchMock
      .mockResolvedValueOnce(json(401, {}))
      .mockResolvedValueOnce(gateway(504));
    refreshAccessTokenServer.mockResolvedValue({
      status: "ok",
      accessToken: "fresh-access",
    });
    await expect(
      serverApiClient.put("/api/v1/thing/", {}),
    ).rejects.toMatchObject({ status: 504, message: MUTATION_TIMEOUT_MESSAGE });
  });

  it("keeps the backend's own message on any other error", async () => {
    fetchMock.mockResolvedValueOnce(
      json(400, {
        hasError: true,
        statusCode: 400,
        message: { general: ["Title is required"] },
      }),
    );
    await expect(
      serverApiClient.post("/api/v1/thing/", {}),
    ).rejects.toMatchObject({ status: 400, message: "Title is required" });
  });
});

describe("serverApiClient — the options can't change the session or the method", () => {
  it("sends the session even when the options say otherwise", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { response: {} }));
    await serverApiClient.get("/api/v1/thing/", undefined, {
      authenticated: false,
      method: "DELETE",
    } as never);
    const sent = fetchMock.mock.calls[0][1] as RequestInit;
    expect(new Headers(sent.headers).get("Authorization")).toBe(
      "Bearer stale-access",
    );
    expect(sent.method).toBe("GET");
  });

  it("keeps the session when the options' headers try to replace it", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { response: {} }));
    await serverApiClient.get("/api/v1/thing/", undefined, {
      headers: { authorization: "Bearer from-options" },
    });
    const sent = fetchMock.mock.calls[0][1] as RequestInit;
    expect(new Headers(sent.headers).get("Authorization")).toBe(
      "Bearer stale-access",
    );
  });

  it("publicServerClient never sends the session, whatever the options say", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { response: {} }));
    await publicServerClient.post("/api/v1/auth/logout/", {}, undefined, {
      authenticated: true,
      method: "GET",
      headers: { Authorization: "Bearer from-options" },
    } as never);
    const sent = fetchMock.mock.calls[0][1] as RequestInit;
    expect(new Headers(sent.headers).has("Authorization")).toBe(false);
    expect(sent.method).toBe("POST");
  });
});

describe("server gateways — a path that would reach another endpoint", () => {
  it.each([
    "/api/v1/x/../admin/",
    "/api/v1/x/%2F/",
    "//evil.example/x/",
  ])("refuses %s before sending anything", async (path) => {
    for (const client of [serverApiClient, publicServerClient]) {
      const error = await client.get(path).catch((e: unknown) => e);
      expect((error as { kind?: string }).kind).toBe("unsafe_path");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("the module's exports", () => {
  it("are the gateways scripts/check-public-calls.ts knows", async () => {
    // A new export that sends a request must be known to scripts/check-public-calls.ts (its
    // CLIENTS or SESSION_CLIENTS) before it is added here (issue 0033).
    expect(Object.keys(await import("./server")).sort()).toEqual([
      "publicServerClient",
      "serverApiClient",
    ]);
  });
});
