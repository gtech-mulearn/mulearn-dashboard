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

const { serverApiClient } = await import("./server");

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
