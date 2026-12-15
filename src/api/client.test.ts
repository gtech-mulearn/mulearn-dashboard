import Cookies from "js-cookie";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const refreshAccessToken = vi.fn();
vi.mock("./refresh.client", () => ({
  refreshAccessToken: (failedWith: string | undefined) =>
    refreshAccessToken(failedWith),
}));

const {
  apiClient,
  ApiError,
  authedFetch,
  LONG_CALL_TIMEOUT_MS,
  publicApiClient,
  toApiError,
} = await import("./client");
const {
  MUTATION_TIMEOUT_MESSAGE,
  MUTATION_UNAVAILABLE_MESSAGE,
  TIMEOUT_MESSAGE,
  UNAVAILABLE_MESSAGE,
} = await import("./errors");

const RID = "req_0193a1b2c3d4e5f60718293a4b5c6d7e";

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  Cookies.set("accessToken", "stale-token");
  Cookies.set("refreshToken", "refresh-token");
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  refreshAccessToken.mockReset();
});

afterEach(() => {
  for (const name of ["accessToken", "refreshToken", "isAuthenticated"])
    Cookies.remove(name);
  vi.unstubAllGlobals();
});

describe("apiClient token expiry", () => {
  it("refreshes once and retries with the new token on a token failure", async () => {
    refreshAccessToken.mockResolvedValue("fresh-token");
    fetchMock
      .mockResolvedValueOnce(
        json(401, {
          hasError: true,
          message: { general: ["Token Expired or Invalid"] },
          statusCode: 1000,
        }),
      )
      .mockResolvedValueOnce(
        json(200, {
          hasError: false,
          statusCode: 200,
          code: "ok",
          message: { general: [] },
          response: { name: "Asha" },
          requestId: RID,
        }),
      );

    // Without a schema, get() unwraps the envelope's response.
    const data = await apiClient.get<{ name: string }>(
      "/api/v1/dashboard/user/info/",
    );

    expect(data).toEqual({ name: "Asha" });
    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    // The token the request was sent with, so the refresh can tell whether it was replaced since.
    expect(refreshAccessToken).toHaveBeenCalledWith("stale-token");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const retry = fetchMock.mock.calls[1][1] as RequestInit;
    expect((retry.headers as Record<string, string>).Authorization).toBe(
      "Bearer fresh-token",
    );
  });

  it("treats statusCode 1000 on a 403 as a token failure, as before", async () => {
    refreshAccessToken.mockResolvedValue("fresh-token");
    fetchMock
      .mockResolvedValueOnce(
        json(403, {
          hasError: true,
          // A PyJWT message that none of the text rules match: only statusCode 1000 says "token".
          message: { general: ["Signature verification failed"] },
          statusCode: 1000,
        }),
      )
      .mockResolvedValueOnce(
        json(200, {
          hasError: false,
          statusCode: 200,
          message: { general: [] },
          response: {},
        }),
      );

    await apiClient.get("/api/v1/dashboard/profile/user-profile/");

    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  describe("when the refresh can't be done", () => {
    const expired = () =>
      json(401, {
        hasError: true,
        message: { general: ["Token Expired or Invalid"] },
        statusCode: 1000,
      });
    const unavailable = () =>
      new ApiError(503, "Couldn't renew your session right now.", undefined, {
        kind: "unavailable",
      });

    it("throws the refresh's error and keeps the session (apiClient)", async () => {
      refreshAccessToken.mockRejectedValue(unavailable());
      fetchMock.mockResolvedValueOnce(expired());

      await expect(
        apiClient.get("/api/v1/dashboard/user/info/"),
      ).rejects.toMatchObject({ status: 503, kind: "unavailable" });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(Cookies.get("accessToken")).toBe("stale-token");
      expect(Cookies.get("refreshToken")).toBe("refresh-token");
    });

    it("throws the refresh's error and keeps the session (blob)", async () => {
      refreshAccessToken.mockRejectedValue(unavailable());
      fetchMock.mockResolvedValueOnce(expired());

      await expect(
        apiClient.get("/api/v1/dashboard/report/", undefined, {
          responseType: "blob",
        }),
      ).rejects.toMatchObject({ kind: "unavailable" });
      expect(Cookies.get("refreshToken")).toBe("refresh-token");
    });

    it("throws the refresh's error and keeps the session (authedFetch)", async () => {
      refreshAccessToken.mockRejectedValue(unavailable());
      fetchMock.mockResolvedValueOnce(expired());

      await expect(
        authedFetch("/api/v1/dashboard/profile/cover/", { method: "POST" }),
      ).rejects.toMatchObject({ kind: "unavailable" });
      expect(Cookies.get("refreshToken")).toBe("refresh-token");
    });

    it("still signs out when the refresh is refused", async () => {
      refreshAccessToken.mockResolvedValue(null);
      fetchMock.mockResolvedValueOnce(expired());

      await expect(
        apiClient.get("/api/v1/dashboard/user/info/"),
      ).rejects.toMatchObject({ status: 401, message: "Session expired" });
      expect(Cookies.get("refreshToken")).toBeUndefined();
    });
  });
});

describe("apiClient errors", () => {
  it("throws an ApiError carrying the envelope's code, requestId, endpoint and field errors", async () => {
    fetchMock.mockResolvedValueOnce(
      json(400, {
        hasError: true,
        statusCode: 400,
        code: "validation_error",
        message: {
          general: [],
          fields: { startsAt: ["Must be in the future."] },
        },
        response: {},
        requestId: RID,
      }),
    );

    const error = await apiClient
      .post("/api/v1/events/", { title: "x" })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as InstanceType<typeof ApiError>;
    expect(apiError.status).toBe(400);
    expect(apiError.message).toBe("Must be in the future.");
    expect(apiError.code).toBe("validation_error");
    expect(apiError.requestId).toBe(RID);
    expect(apiError.endpoint).toBe("/api/v1/events/");
    expect(apiError.fieldErrors).toEqual({
      startsAt: ["Must be in the future."],
    });
    expect(refreshAccessToken).not.toHaveBeenCalled();
  });

  it("keeps today's message for a legacy failure envelope", async () => {
    fetchMock.mockResolvedValueOnce(
      json(400, {
        hasError: true,
        statusCode: 400,
        message: { general: ["Event not found."] },
        response: {},
      }),
    );

    const error = (await apiClient
      .get("/api/v1/public/events/x/")
      .catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;

    expect(error.message).toBe("Event not found.");
    expect(error.code).toBeUndefined();
  });
});

const MB = 1024 * 1024;

/** A FormData whose files add up to `sizes` megabytes, one file per size. */
function formWith(...sizes: number[]) {
  const form = new FormData();
  form.append("title", "Launch");
  sizes.forEach((size, index) => {
    form.append(
      `file${index}`,
      new File([new Uint8Array(size * MB)], `file${index}.png`, {
        type: "image/png",
      }),
    );
  });
  return form;
}

const ok = () =>
  json(200, {
    hasError: false,
    statusCode: 200,
    message: { general: [] },
    response: {},
  });

describe("upload size limit", () => {
  it("refuses a 12 MB form through apiClient before fetch is called", async () => {
    const error = (await apiClient
      .post("/api/v1/dashboard/ig/create/", formWith(12), undefined, {
        isFormData: true,
      })
      .catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(413);
    expect(error.kind).toBe("upload_too_large");
    expect(error.message).toBe("This upload is too large (10 MB maximum)");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(refreshAccessToken).not.toHaveBeenCalled();
  });

  it("counts every file in the form, not just the first", async () => {
    const error = (await apiClient
      .post("/api/v1/dashboard/ig/create/", formWith(4, 4, 4), undefined, {
        isFormData: true,
      })
      .catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;

    expect(error.kind).toBe("upload_too_large");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses a 12 MB form through authedFetch before fetch is called", async () => {
    const error = (await authedFetch("/api/v1/dashboard/profile/cover/", {
      method: "POST",
      body: formWith(12),
    }).catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(413);
    expect(error.kind).toBe("upload_too_large");
    expect(error.message).toBe("This upload is too large (10 MB maximum)");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(refreshAccessToken).not.toHaveBeenCalled();
  });

  it("sends a 9 MB form through apiClient", async () => {
    fetchMock.mockResolvedValueOnce(ok());

    await apiClient.post(
      "/api/v1/dashboard/ig/create/",
      formWith(9),
      undefined,
      {
        isFormData: true,
      },
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("sends a 9 MB form through authedFetch", async () => {
    fetchMock.mockResolvedValueOnce(ok());

    const res = await authedFetch("/api/v1/dashboard/profile/cover/", {
      method: "POST",
      body: formWith(9),
    });

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("gives a 413 from the server the same kind, without a retry", async () => {
    // nginx answers a body over client_max_body_size with an HTML page, not an envelope.
    fetchMock.mockResolvedValueOnce(
      new Response("<html>413 Request Entity Too Large</html>", {
        status: 413,
        headers: { "Content-Type": "text/html" },
      }),
    );

    const error = (await apiClient
      .post("/api/v1/dashboard/ig/create/", formWith(1), undefined, {
        isFormData: true,
      })
      .catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;

    expect(error.status).toBe(413);
    expect(error.kind).toBe("upload_too_large");
    expect(error.message).toBe("This upload is too large (10 MB maximum)");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("gives a 413 read through toApiError the same kind", async () => {
    const error = await toApiError(
      new Response("<html>413</html>", { status: 413 }),
      "/api/v1/dashboard/profile/cover/",
    );

    expect(error.kind).toBe("upload_too_large");
    expect(error.message).toBe("This upload is too large (10 MB maximum)");
  });
});

describe("429 responses", () => {
  const throttled = (headers: Record<string, string> = {}, body?: unknown) =>
    new Response(body === undefined ? "" : JSON.stringify(body), {
      status: 429,
      headers: { "Content-Type": "application/json", ...headers },
    });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("reads Retry-After in seconds", async () => {
    fetchMock.mockResolvedValueOnce(throttled({ "Retry-After": "12" }));

    const error = (await apiClient
      .get("/api/v1/public/college/x/")
      .catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;

    expect(error.status).toBe(429);
    expect(error.kind).toBe("rate_limited");
    expect(error.retryAfter).toBe(12);
    expect(error.message).toBe("Too many attempts, try again in 12 seconds");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(refreshAccessToken).not.toHaveBeenCalled();
  });

  it("reads Retry-After as an HTTP date", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-29T10:00:00Z"));
    fetchMock.mockResolvedValueOnce(
      throttled({ "Retry-After": "Sun, 29 Nov 2026 10:01:30 GMT" }),
    );

    const error = (await apiClient
      .get("/api/v1/public/college/x/")
      .catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;

    expect(error.kind).toBe("rate_limited");
    expect(error.retryAfter).toBe(90);
    expect(error.message).toBe("Too many attempts, try again in 90 seconds");
  });

  it("waits 30 s when the header is missing", async () => {
    fetchMock.mockResolvedValueOnce(throttled());

    const error = (await apiClient
      .get("/api/v1/public/college/x/")
      .catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;

    expect(error.kind).toBe("rate_limited");
    expect(error.retryAfter).toBe(30);
    expect(error.message).toBe("Too many attempts, try again in 30 seconds");
  });

  it("waits 30 s when the header can't be read", async () => {
    fetchMock.mockResolvedValueOnce(throttled({ "Retry-After": "soon" }));

    const error = (await apiClient
      .get("/api/v1/public/college/x/")
      .catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;

    expect(error.retryAfter).toBe(30);
  });

  it("keeps the backend's message for the open-collaboration limit, a 400 with statusCode 429", async () => {
    // collaboration_views.py: get_failure_response(status_code=429) sets only the body's
    // statusCode; the HTTP status stays 400, so it isn't treated as rate limiting.
    const message =
      "You already have 5 open/pending collaboration posts. Resolve those before posting more.";
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          hasError: true,
          statusCode: 429,
          message: { general: [message] },
          response: {},
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      ),
    );

    const error = (await apiClient
      .post("/api/v1/dashboard/company/collaborations/", { title: "x" })
      .catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;

    expect(error.status).toBe(400);
    expect(error.kind).toBeUndefined();
    expect(error.message).toBe(message);
  });

  it("keeps the backend's message on a real HTTP 429 with a body", async () => {
    fetchMock.mockResolvedValueOnce(
      throttled(
        {},
        {
          hasError: true,
          statusCode: 429,
          message: { general: ["Slow down, please."] },
          response: {},
        },
      ),
    );

    const error = (await apiClient
      .post("/api/v1/dashboard/company/collaborations/", { title: "x" })
      .catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;

    expect(error.status).toBe(429);
    expect(error.kind).toBe("rate_limited");
    expect(error.retryAfter).toBe(30);
    expect(error.message).toBe("Slow down, please.");
  });

  it("keeps DRF's throttle message from a legacy view", async () => {
    fetchMock.mockResolvedValueOnce(
      throttled(
        { "Retry-After": "5" },
        { detail: "Request was throttled. Expected available in 5 seconds." },
      ),
    );

    const error = (await apiClient
      .get("/api/v1/public/college/x/")
      .catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;

    expect(error.retryAfter).toBe(5);
    expect(error.message).toBe(
      "Request was throttled. Expected available in 5 seconds.",
    );
  });

  it("gives a 429 read through toApiError the kind and the wait", async () => {
    const error = await toApiError(
      throttled({ "Retry-After": "7" }),
      "/api/v1/dashboard/profile/cover/",
    );

    expect(error.kind).toBe("rate_limited");
    expect(error.retryAfter).toBe(7);
  });

  it("leaves other errors without a kind", async () => {
    fetchMock.mockResolvedValueOnce(
      json(400, {
        hasError: true,
        statusCode: 400,
        message: { general: ["Event not found."] },
        response: {},
      }),
    );

    const error = (await apiClient
      .get("/api/v1/public/events/x/")
      .catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;

    expect(error.kind).toBeUndefined();
    expect(error.retryAfter).toBeUndefined();
  });
});

describe("timeouts", () => {
  /** A fetch that never answers, and rejects as a real fetch does when its signal aborts. */
  function hangUntilAborted(_url: string, init: RequestInit) {
    return new Promise<Response>((_resolve, reject) => {
      const abort = () =>
        reject(new DOMException("The operation was aborted.", "AbortError"));
      // As a real fetch does, a signal aborted before the call rejects at once.
      if (init.signal?.aborted) abort();
      init.signal?.addEventListener("abort", abort);
    });
  }

  /** Settles `promise` into a box, so a test can check it is still pending. */
  function track<T>(promise: Promise<T>) {
    const box: { settled: boolean; value?: T; error?: unknown } = {
      settled: false,
    };
    promise.then(
      (value) => {
        box.settled = true;
        box.value = value;
      },
      (error: unknown) => {
        box.settled = true;
        box.error = error;
      },
    );
    return box;
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("aborts an unmarked call at 12 s with a timeout ApiError", async () => {
    fetchMock.mockImplementation(hangUntilAborted);

    const call = track(apiClient.get("/api/v1/leaderboard/students/?x=1"));

    await vi.advanceTimersByTimeAsync(11_999);
    expect(call.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect(call.settled).toBe(true);
    const error = call.error as InstanceType<typeof ApiError>;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.kind).toBe("timeout");
    expect(error.status).toBe(504);
    expect(error.message).toBe("This is taking too long. Please try again.");
    expect(error.code).toBeUndefined();
    expect(error.endpoint).toBe("/api/v1/leaderboard/students/");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect((fetchMock.mock.calls[0][1] as RequestInit).signal?.aborted).toBe(
      true,
    );
  });

  it("keeps a marked call running at 12 s, and aborts it at 32 s", async () => {
    fetchMock.mockImplementation(hangUntilAborted);

    const call = track(
      apiClient.get("/api/v1/leaderboard/students/", undefined, {
        timeoutMs: 32_000,
      }),
    );

    await vi.advanceTimersByTimeAsync(12_000);
    expect(call.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(19_999);
    expect(call.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect(call.settled).toBe(true);
    expect((call.error as InstanceType<typeof ApiError>).kind).toBe("timeout");
  });

  it("gives an upload the longer upload limit without marking", async () => {
    fetchMock.mockImplementation(hangUntilAborted);

    const call = track(
      apiClient.post("/api/v1/dashboard/ig/create/", formWith(1), undefined, {
        isFormData: true,
      }),
    );

    await vi.advanceTimersByTimeAsync(119_999);
    expect(call.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect((call.error as InstanceType<typeof ApiError>).kind).toBe("timeout");
  });

  it("gives an unmarked /api/v1/dashboard/ call the 32 s admin limit", async () => {
    fetchMock.mockImplementation(hangUntilAborted);

    const call = track(
      apiClient.get("/api/v1/dashboard/company/admin-summary/"),
    );

    await vi.advanceTimersByTimeAsync(31_999);
    expect(call.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    const error = call.error as InstanceType<typeof ApiError>;
    expect(error.kind).toBe("timeout");
    expect(error.message).toBe(TIMEOUT_MESSAGE);
  });

  it("lets an explicit timeoutMs win over the path's default", async () => {
    fetchMock.mockImplementation(hangUntilAborted);

    const call = track(
      apiClient.get("/api/v1/dashboard/company/admin-summary/", undefined, {
        timeoutMs: 5_000,
      }),
    );

    await vi.advanceTimersByTimeAsync(5_000);

    expect((call.error as InstanceType<typeof ApiError>).kind).toBe("timeout");
  });

  it("gives a JSON mutation outside /dashboard/ 32 s, and says it may still go through", async () => {
    fetchMock.mockImplementation(hangUntilAborted);

    const call = track(apiClient.post("/api/v1/register/", { name: "Asha" }));

    await vi.advanceTimersByTimeAsync(31_999);
    expect(call.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    const error = call.error as InstanceType<typeof ApiError>;
    expect(error.kind).toBe("timeout");
    expect(error.message).toBe(MUTATION_TIMEOUT_MESSAGE);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("gives an upload timeout the mutation message", async () => {
    fetchMock.mockImplementation(hangUntilAborted);

    const call = track(
      apiClient.post("/api/v1/dashboard/ig/create/", formWith(1), undefined, {
        isFormData: true,
      }),
    );
    await vi.advanceTimersByTimeAsync(120_000);

    expect((call.error as InstanceType<typeof ApiError>).message).toBe(
      MUTATION_TIMEOUT_MESSAGE,
    );
  });

  it("gives a gateway 504 on a mutation the mutation message, keeping the code", async () => {
    fetchMock.mockResolvedValueOnce(
      json(504, {
        hasError: true,
        statusCode: 504,
        code: "gateway_timeout",
        message: { general: ["The server took too long to answer."] },
        response: {},
      }),
    );

    const error = (await apiClient
      .patch("/api/v1/dashboard/roles/bulk-assign/", { users: [] })
      .catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;

    expect(error.kind).toBe("timeout");
    expect(error.code).toBe("gateway_timeout");
    expect(error.message).toBe(MUTATION_TIMEOUT_MESSAGE);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("tells a mutation the backend stopped at its deadline to try again: nothing was changed", async () => {
    fetchMock.mockResolvedValueOnce(
      json(503, {
        hasError: true,
        statusCode: 503,
        code: "platform.deadline_exceeded",
        message: { general: ["The server is busy. Try again in a moment."] },
        response: {},
      }),
    );

    const error = (await apiClient
      .post("/api/v1/register/", { name: "Asha" })
      .catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;

    expect(error.kind).toBe("timeout");
    expect(error.code).toBe("platform.deadline_exceeded");
    expect(error.message).toBe(TIMEOUT_MESSAGE);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("gives a lookup sent as a POST a read's 12 s limit and message", async () => {
    fetchMock.mockImplementation(hangUntilAborted);

    const call = track(
      apiClient.post(
        "/api/v1/register/state/list/",
        { country: "c1" },
        undefined,
        { readsOnly: true },
      ),
    );

    await vi.advanceTimersByTimeAsync(11_999);
    expect(call.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    const error = call.error as InstanceType<typeof ApiError>;
    expect(error.kind).toBe("timeout");
    expect(error.message).toBe(TIMEOUT_MESSAGE);
  });

  it("gives a lookup sent as a PUT the read's message for a gateway 504", async () => {
    fetchMock.mockResolvedValueOnce(
      json(504, {
        hasError: true,
        statusCode: 504,
        code: "gateway_timeout",
        message: { general: ["The server took too long to answer."] },
        response: {},
      }),
    );

    const error = (await apiClient
      .put("/api/v1/dashboard/roles/bulk-assign/r1/", {}, undefined, {
        readsOnly: true,
      })
      .catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;

    expect(error.kind).toBe("timeout");
    expect(error.message).toBe(TIMEOUT_MESSAGE);
  });

  it("gives a gateway 502 page on a mutation the mutation message", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("<html>502</html>", { status: 502 }),
    );

    const error = (await apiClient
      .delete("/api/v1/register/x/")
      .catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;

    expect(error.kind).toBe("unavailable");
    expect(error.message).toBe(MUTATION_UNAVAILABLE_MESSAGE);
  });

  it("does not cut a blob download whose body keeps arriving", async () => {
    // Headers at once, then a chunk every 20 s for 100 s: longer than 32 s in all, never idle 32 s.
    const encoder = new TextEncoder();
    fetchMock.mockResolvedValueOnce(
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            let sent = 0;
            const tick = () => {
              controller.enqueue(encoder.encode(`row${sent}\n`));
              sent++;
              if (sent < 5) setTimeout(tick, 20_000);
              else controller.close();
            };
            setTimeout(tick, 20_000);
          },
        }),
        { status: 200, headers: { "Content-Type": "text/csv" } },
      ),
    );

    const call = track(
      apiClient.get<Blob>("/api/v1/dashboard/error-log/x/", undefined, {
        responseType: "blob",
        timeoutMs: LONG_CALL_TIMEOUT_MS,
      }),
    );
    await vi.advanceTimersByTimeAsync(100_000);

    expect(call.error).toBeUndefined();
    expect(call.settled).toBe(true);
    const blob = call.value as Blob;
    expect(await blob.text()).toBe("row0\nrow1\nrow2\nrow3\nrow4\n");
    expect(blob.type).toBe("text/csv");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("starts a download's limit again when its headers arrive", async () => {
    // Headers at 30 s, the whole body 20 s later: 50 s in all, never silent for 32 s.
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          setTimeout(
            () =>
              resolve(
                new Response(
                  new ReadableStream<Uint8Array>({
                    start(controller) {
                      setTimeout(() => {
                        controller.enqueue(new TextEncoder().encode("a,b\n"));
                        controller.close();
                      }, 20_000);
                    },
                  }),
                  { status: 200, headers: { "Content-Type": "text/csv" } },
                ),
              ),
            30_000,
          );
        }),
    );

    const call = track(
      apiClient.get<Blob>("/api/v1/dashboard/user/csv/", undefined, {
        responseType: "blob",
        timeoutMs: LONG_CALL_TIMEOUT_MS,
      }),
    );
    await vi.advanceTimersByTimeAsync(60_000);

    expect(call.error).toBeUndefined();
    expect(await (call.value as Blob).text()).toBe("a,b\n");
  });

  it("cuts a blob download whose headers never arrive at its limit", async () => {
    fetchMock.mockImplementation(hangUntilAborted);

    const call = track(
      apiClient.get("/api/v1/dashboard/user/csv/", undefined, {
        responseType: "blob",
        timeoutMs: LONG_CALL_TIMEOUT_MS,
      }),
    );
    await vi.advanceTimersByTimeAsync(31_999);
    expect(call.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect((call.error as InstanceType<typeof ApiError>).kind).toBe("timeout");
    expect((fetchMock.mock.calls[0][1] as RequestInit).signal?.aborted).toBe(
      true,
    );
  });

  it("cuts a blob download whose body goes quiet for the whole limit", async () => {
    const encoder = new TextEncoder();
    fetchMock.mockResolvedValueOnce(
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            setTimeout(
              () => controller.enqueue(encoder.encode("row\n")),
              10_000,
            );
          },
        }),
        { status: 200 },
      ),
    );

    const call = track(
      apiClient.get("/api/v1/dashboard/user/csv/", undefined, {
        responseType: "blob",
        timeoutMs: LONG_CALL_TIMEOUT_MS,
      }),
    );
    // 10 s to the first chunk, then 32 s of silence.
    await vi.advanceTimersByTimeAsync(41_999);
    expect(call.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect((call.error as InstanceType<typeof ApiError>).kind).toBe("timeout");
  });

  it("times out a JSON response whose body stops arriving", async () => {
    // Headers arrive, the body never finishes.
    fetchMock.mockResolvedValueOnce(
      new Response(new ReadableStream({ start() {} }), { status: 200 }),
    );

    const call = track(apiClient.get("/api/v1/leaderboard/students/"));

    await vi.advanceTimersByTimeAsync(12_000);

    expect((call.error as InstanceType<typeof ApiError>).kind).toBe("timeout");
  });

  it("clears the timer when the call succeeds", async () => {
    fetchMock.mockResolvedValueOnce(ok());

    await apiClient.get("/api/v1/leaderboard/students/");

    expect(vi.getTimerCount()).toBe(0);
  });

  it("clears the timer when a blob download succeeds", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("a,b\n1,2", {
        status: 200,
        headers: { "Content-Type": "text/csv" },
      }),
    );

    const blob = await apiClient.get<Blob>(
      "/api/v1/dashboard/user/csv/",
      undefined,
      {
        responseType: "blob",
        timeoutMs: 32_000,
      },
    );

    expect(await blob.text()).toBe("a,b\n1,2");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("clears the timer when the call fails with an HTTP error", async () => {
    fetchMock.mockResolvedValueOnce(
      json(400, {
        hasError: true,
        statusCode: 400,
        message: { general: ["Event not found."] },
        response: {},
      }),
    );

    const error = await apiClient
      .get("/api/v1/public/events/x/")
      .catch((caught: unknown) => caught);

    expect((error as InstanceType<typeof ApiError>).kind).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("clears every timer through refresh-and-retry, and gives the retry its own limit", async () => {
    refreshAccessToken.mockResolvedValue("fresh-token");
    fetchMock
      .mockResolvedValueOnce(
        json(401, {
          hasError: true,
          message: { general: ["Token Expired or Invalid"] },
          statusCode: 1000,
        }),
      )
      .mockResolvedValueOnce(ok());

    await apiClient.get("/api/v1/leaderboard/students/");

    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [first, retry] = fetchMock.mock.calls.map(
      (call) => (call[1] as RequestInit).signal,
    );
    expect(first).toBeInstanceOf(AbortSignal);
    expect(retry).toBeInstanceOf(AbortSignal);
    expect(retry).not.toBe(first);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("times out a retry after refresh that never answers, without signing out", async () => {
    refreshAccessToken.mockResolvedValue("fresh-token");
    fetchMock
      .mockResolvedValueOnce(
        json(401, {
          hasError: true,
          message: { general: ["Token Expired or Invalid"] },
          statusCode: 1000,
        }),
      )
      .mockImplementationOnce(hangUntilAborted);

    const call = track(apiClient.get("/api/v1/leaderboard/students/"));
    await vi.advanceTimersByTimeAsync(12_000);

    expect((call.error as InstanceType<typeof ApiError>).kind).toBe("timeout");
    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(Cookies.get("refreshToken")).toBe("refresh-token");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("never refreshes the token for an aborted call", async () => {
    fetchMock.mockImplementation(hangUntilAborted);

    const call = track(apiClient.get("/api/v1/leaderboard/students/"));
    await vi.advanceTimersByTimeAsync(12_000);

    expect((call.error as InstanceType<typeof ApiError>).kind).toBe("timeout");
    expect(refreshAccessToken).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(Cookies.get("accessToken")).toBe("stale-token");
  });

  it("keeps the envelope's code on a 504, and gives it kind timeout", async () => {
    fetchMock.mockResolvedValueOnce(
      json(504, {
        hasError: true,
        statusCode: 504,
        code: "gateway_timeout",
        message: { general: ["The server took too long to respond."] },
        response: {},
        requestId: RID,
      }),
    );

    const error = (await apiClient
      .get("/api/v1/leaderboard/students/")
      .catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;

    expect(error.status).toBe(504);
    expect(error.kind).toBe("timeout");
    expect(error.code).toBe("gateway_timeout");
    expect(error.requestId).toBe(RID);
    expect(error.message).toBe("This is taking too long. Please try again.");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(refreshAccessToken).not.toHaveBeenCalled();
  });

  it("gives a 502 page from the gateway kind unavailable, worded for a read", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("<html>502 Bad Gateway</html>", {
        status: 502,
        headers: { "Content-Type": "text/html" },
      }),
    );

    const error = (await apiClient
      .get("/api/v1/dashboard/user/csv/", undefined, {
        responseType: "blob",
        timeoutMs: 32_000,
      })
      .catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;

    expect(error.status).toBe(502);
    expect(error.kind).toBe("unavailable");
    expect(error.code).toBeUndefined();
    expect(error.message).toBe(UNAVAILABLE_MESSAGE);
  });

  it("leaves a 500 and a 503 without a kind, as before", async () => {
    fetchMock
      .mockResolvedValueOnce(
        json(500, {
          hasError: true,
          statusCode: 500,
          code: "internal_error",
          message: { general: ["Something went wrong. Please try again."] },
          response: {},
        }),
      )
      .mockResolvedValueOnce(new Response("", { status: 503 }));

    const internal = (await apiClient
      .get("/api/v1/leaderboard/students/")
      .catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;
    const unavailable = (await apiClient
      .get("/api/v1/leaderboard/students/")
      .catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;

    expect(internal.kind).toBeUndefined();
    expect(internal.message).toBe("Something went wrong. Please try again.");
    expect(unavailable.kind).toBeUndefined();
  });

  it("starts the limit again when the headers arrive, so a slow JSON body isn't cut", async () => {
    // Headers at 11 s, then a chunk 9 s later and another 9 s after that: 29 s in all, never
    // silent for 12 s. nginx limits only silence too.
    const encoder = new TextEncoder();
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          setTimeout(
            () =>
              resolve(
                new Response(
                  new ReadableStream<Uint8Array>({
                    start(controller) {
                      setTimeout(
                        () =>
                          controller.enqueue(
                            encoder.encode('{"response": {"ok": '),
                          ),
                        9_000,
                      );
                      setTimeout(() => {
                        controller.enqueue(encoder.encode("true}}"));
                        controller.close();
                      }, 18_000);
                    },
                  }),
                  {
                    status: 200,
                    headers: { "Content-Type": "application/json" },
                  },
                ),
              ),
            11_000,
          );
        }),
    );

    const call = track(apiClient.get("/api/v1/leaderboard/students/"));
    await vi.advanceTimersByTimeAsync(40_000);

    expect(call.error).toBeUndefined();
    expect(call.value).toEqual({ ok: true });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("reads a JSON body that isn't JSON as no body, as before", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("<html>Server Error</html>", { status: 500 }),
    );

    const error = (await apiClient
      .get("/api/v1/leaderboard/students/")
      .catch((caught: unknown) => caught)) as InstanceType<typeof ApiError>;

    expect(error.status).toBe(500);
    expect(error.data).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("gives a large upload more time: its files at 32 KB/s, plus 32 s", async () => {
    fetchMock.mockImplementation(hangUntilAborted);

    // 9 MB takes 288 s at 32 KB/s; 320 s with the 32 s on top.
    const call = track(
      apiClient.post("/api/v1/dashboard/ig/create/", formWith(9), undefined, {
        isFormData: true,
      }),
    );

    await vi.advanceTimersByTimeAsync(319_999);
    expect(call.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect((call.error as InstanceType<typeof ApiError>).kind).toBe("timeout");
  });

  it.each([
    "/api/v1/public/lc-report/csv/",
    "/api/v1/public/lc-enrollment/csv/?year=2026",
  ])("gives %s, a 30 s path in nginx outside /dashboard/, 32 s", async (path) => {
    fetchMock.mockImplementation(hangUntilAborted);

    const call = track(publicApiClient.get(path));

    await vi.advanceTimersByTimeAsync(31_999);
    expect(call.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect((call.error as InstanceType<typeof ApiError>).kind).toBe("timeout");
  });

  it("never fires at once for a limit too long for setTimeout", async () => {
    fetchMock.mockImplementation(hangUntilAborted);

    const huge = track(
      apiClient.get("/api/v1/leaderboard/students/", undefined, {
        timeoutMs: 2 ** 31,
      }),
    );
    const endless = track(
      apiClient.get("/api/v1/leaderboard/students/", undefined, {
        timeoutMs: Number.POSITIVE_INFINITY,
      }),
    );
    await vi.advanceTimersByTimeAsync(600_000);

    expect(huge.settled).toBe(false);
    expect(endless.settled).toBe(false);
  });

  it("limits authedFetch until the headers arrive, with the mutation message", async () => {
    fetchMock.mockImplementation(hangUntilAborted);

    const call = track(
      authedFetch("/api/v1/dashboard/profile/cover/", {
        method: "POST",
        body: formWith(1),
      }),
    );

    await vi.advanceTimersByTimeAsync(119_999);
    expect(call.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    const error = call.error as InstanceType<typeof ApiError>;
    expect(error.kind).toBe("timeout");
    expect(error.status).toBe(504);
    expect(error.message).toBe(MUTATION_TIMEOUT_MESSAGE);
    expect((fetchMock.mock.calls[0][1] as RequestInit).signal?.aborted).toBe(
      true,
    );
    expect(refreshAccessToken).not.toHaveBeenCalled();
  });

  it.each([
    ["AbortSignal.any", true, false],
    ["its own linked signal", false, false],
    ["AbortSignal.any, aborted before the call", true, true],
    ["its own linked signal, aborted before the call", false, true],
  ])("still lets authedFetch's caller abort the call (%s)", async (_name, hasAny, early) => {
    const any = AbortSignal.any;
    if (!hasAny) (AbortSignal as unknown as { any?: unknown }).any = undefined;
    try {
      fetchMock.mockImplementation(hangUntilAborted);
      const caller = new AbortController();
      if (early) caller.abort();

      const call = track(
        authedFetch("/api/v1/projects/", {
          method: "POST",
          body: formWith(1),
          signal: caller.signal,
        }),
      );
      await vi.advanceTimersByTimeAsync(0);
      expect(call.settled).toBe(early);
      caller.abort();
      await vi.advanceTimersByTimeAsync(0);

      expect(call.settled).toBe(true);
      expect((call.error as Error).name).toBe("AbortError");
      expect((fetchMock.mock.calls[0][1] as RequestInit).signal?.aborted).toBe(
        true,
      );
    } finally {
      AbortSignal.any = any;
    }
  });

  it("still cuts authedFetch at its limit when the caller passes a signal", async () => {
    fetchMock.mockImplementation(hangUntilAborted);
    const caller = new AbortController();

    const call = track(
      authedFetch("/api/v1/projects/", {
        method: "POST",
        body: formWith(1),
        signal: caller.signal,
      }),
    );
    await vi.advanceTimersByTimeAsync(120_000);

    const error = call.error as InstanceType<typeof ApiError>;
    expect(error.kind).toBe("timeout");
    expect(error.message).toBe(MUTATION_TIMEOUT_MESSAGE);
    // The fetch itself is aborted, not left running; the caller's own signal is untouched.
    expect((fetchMock.mock.calls[0][1] as RequestInit).signal?.aborted).toBe(
      true,
    );
    expect(caller.signal.aborted).toBe(false);
  });

  it("leaves authedFetch's body to its caller, with no limit", async () => {
    // Headers at once, the body 200 s later.
    const encoder = new TextEncoder();
    fetchMock.mockResolvedValueOnce(
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            setTimeout(() => {
              controller.enqueue(encoder.encode('{"ok": true}'));
              controller.close();
            }, 200_000);
          },
        }),
        { status: 200 },
      ),
    );

    const res = await authedFetch("/api/v1/dashboard/profile/cover/", {
      method: "POST",
      body: formWith(1),
    });
    // Only the body's own timer is left: the limit's was cleared with the headers.
    expect(vi.getTimerCount()).toBe(1);
    const body = track(res.json());
    await vi.advanceTimersByTimeAsync(200_000);

    expect(body.value).toEqual({ ok: true });
  });

  /** A 400 whose headers come at `headersAt` and whose JSON body comes in parts at `partsAt`. */
  function slowFailure(headersAt: number, partsAt: number[]) {
    const encoder = new TextEncoder();
    const parts = [
      '{"hasError": true, "statusCode": 400, ',
      '"message": {"general": ["Bad file"]}}',
    ];
    return () =>
      new Promise<Response>((resolve) => {
        setTimeout(
          () =>
            resolve(
              new Response(
                new ReadableStream<Uint8Array>({
                  start(controller) {
                    partsAt.forEach((at, i) => {
                      setTimeout(() => {
                        controller.enqueue(encoder.encode(parts[i]));
                        if (i === parts.length - 1) controller.close();
                      }, at);
                    });
                  },
                }),
                {
                  status: 400,
                  headers: { "Content-Type": "application/json" },
                },
              ),
            ),
          headersAt,
        );
      });
  }

  it("keeps a failed authedFetch's answer while its error body keeps arriving", async () => {
    // A small upload's limit is 120 s. Headers at 110 s, then a part 100 s later and another 100 s
    // after that: 310 s in all, never silent for 120 s.
    fetchMock.mockImplementationOnce(slowFailure(110_000, [100_000, 200_000]));

    const call = track(
      authedFetch("/api/v1/dashboard/profile/cover/", {
        method: "POST",
        body: formWith(1),
      }),
    );
    await vi.advanceTimersByTimeAsync(320_000);

    expect(call.error).toBeUndefined();
    expect(call.value?.status).toBe(400);
    expect(await call.value?.json()).toEqual({
      hasError: true,
      statusCode: 400,
      message: { general: ["Bad file"] },
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("cuts a failed authedFetch whose error body goes quiet for the whole limit", async () => {
    // Headers at once, the first part 10 s later, then nothing for longer than 120 s.
    fetchMock.mockImplementationOnce(slowFailure(0, [10_000, 500_000]));

    const call = track(
      authedFetch("/api/v1/dashboard/profile/cover/", {
        method: "POST",
        body: formWith(1),
      }),
    );
    await vi.advanceTimersByTimeAsync(129_000);
    expect(call.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(2_000);

    expect(call.error).toBeInstanceOf(ApiError);
    expect((call.error as ApiError).kind).toBe("timeout");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("gives authedFetch's retry after a refresh its own limit", async () => {
    refreshAccessToken.mockResolvedValue("fresh-token");
    fetchMock
      .mockResolvedValueOnce(
        json(401, {
          hasError: true,
          message: { general: ["Token Expired or Invalid"] },
          statusCode: 1000,
        }),
      )
      .mockImplementationOnce(hangUntilAborted);

    const call = track(
      authedFetch("/api/v1/dashboard/profile/cover/", {
        method: "PUT",
        body: formWith(1),
      }),
    );
    await vi.advanceTimersByTimeAsync(119_999);
    expect(call.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect((call.error as InstanceType<typeof ApiError>).kind).toBe("timeout");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("passes a network failure through unchanged", async () => {
    const failure = new TypeError("Failed to fetch");
    fetchMock.mockRejectedValueOnce(failure);

    const error = await apiClient
      .get("/api/v1/leaderboard/students/")
      .catch((caught: unknown) => caught);

    expect(error).toBe(failure);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("gateways — the options can't change the session or the method", () => {
  const ok = () =>
    json(200, {
      hasError: false,
      statusCode: 200,
      code: "ok",
      message: { general: [] },
      response: {},
      requestId: RID,
    });
  // A value typed wider than ClientOptions, as a spread object or one built elsewhere can be.
  const wider = (extra: Record<string, unknown>) => extra as never;

  it("apiClient sends the session even when the options say otherwise", async () => {
    fetchMock.mockResolvedValueOnce(ok());
    await apiClient.get(
      "/api/v1/dashboard/user/info/",
      undefined,
      wider({ authenticated: false, method: "DELETE" }),
    );
    const sent = fetchMock.mock.calls[0][1] as RequestInit;
    expect((sent.headers as Record<string, string>).Authorization).toBe(
      "Bearer stale-token",
    );
    expect(sent.method).toBe("GET");
  });

  it("publicApiClient never sends the session, whatever the options say", async () => {
    fetchMock.mockResolvedValueOnce(ok());
    await publicApiClient.post(
      "/api/v1/register/",
      {},
      undefined,
      wider({ authenticated: true }),
    );
    const sent = fetchMock.mock.calls[0][1] as RequestInit;
    expect(
      (sent.headers as Record<string, string>).Authorization,
    ).toBeUndefined();
    expect(sent.method).toBe("POST");
  });

  it("publicApiClient drops an Authorization header passed in the options", async () => {
    fetchMock.mockResolvedValueOnce(ok());
    await publicApiClient.get("/api/v1/public/x/", undefined, {
      headers: { Authorization: "Bearer from-options" },
    });
    const sent = fetchMock.mock.calls[0][1] as RequestInit;
    expect(new Headers(sent.headers).has("Authorization")).toBe(false);
  });

  it("apiClient keeps the session when the options' headers try to clear it", async () => {
    fetchMock.mockResolvedValueOnce(ok());
    await apiClient.get("/api/v1/dashboard/user/info/", undefined, {
      headers: { Authorization: "" },
    });
    const sent = fetchMock.mock.calls[0][1] as RequestInit;
    expect(new Headers(sent.headers).get("Authorization")).toBe(
      "Bearer stale-token",
    );
  });

  it("authedFetch sends the session, not an Authorization header the caller passes", async () => {
    fetchMock.mockResolvedValueOnce(ok());
    await authedFetch("/api/v1/projects/", {
      method: "POST",
      headers: [["Authorization", "Bearer from-caller"]],
    });
    const sent = fetchMock.mock.calls[0][1] as RequestInit;
    expect(new Headers(sent.headers).get("Authorization")).toBe(
      "Bearer stale-token",
    );
  });

  it("authedFetch sends one Authorization header whatever the case of the caller's", async () => {
    fetchMock.mockResolvedValueOnce(ok());
    await authedFetch("/api/v1/projects/", {
      method: "POST",
      headers: { authorization: "Bearer from-caller", "X-Trace": "1" },
    });
    const sent = new Headers(
      (fetchMock.mock.calls[0][1] as RequestInit).headers,
    );
    expect(sent.get("Authorization")).toBe("Bearer stale-token");
    expect(sent.get("X-Trace")).toBe("1");
  });
});

describe("gateways — a path that would reach another endpoint", () => {
  it.each([
    "/api/v1/public/x/../../admin/",
    "/api/v1/public/x/%2e%2E/admin/",
    "/api/v1/public/x/a%2Fb/",
    "/api/v1/public/x/a\\..\\b/",
    "//evil.example/api/v1/x/",
    "api/v1/x/",
  ])("refuses %s before sending anything", async (path) => {
    for (const send of [
      () => publicApiClient.get(path),
      () => apiClient.post(path, {}),
      () => authedFetch(path, { method: "GET" }),
    ]) {
      const error = await send().catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ApiError);
      expect((error as InstanceType<typeof ApiError>).kind).toBe("unsafe_path");
      expect((error as InstanceType<typeof ApiError>).status).toBe(400);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends a path whose query string holds what a path may not", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { response: {} }));
    await publicApiClient.get("/api/v1/public/x/?next=//a/../b%2F");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("the module's exports", () => {
  it("are the gateways scripts/check-public-calls.ts knows, and values that send nothing", async () => {
    // A new export that sends a request without the session must be in
    // scripts/check-public-calls.ts's CLIENTS before it is added here, or the check can't see its
    // calls (issue 0033). One that sends the session when there is one, as apiClient and
    // authedFetch do, needs nothing there.
    expect(Object.keys(await import("./client")).sort()).toEqual([
      "ApiError",
      "DEFAULT_TIMEOUT_MS",
      "LONG_CALL_TIMEOUT_MS",
      "UPLOAD_TIMEOUT_MS",
      "apiClient",
      "authedFetch",
      "parseApiError",
      "publicApiClient",
      "toApiError",
    ]);
  });
});
