import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The client's own time limits stay off unless NEXT_PUBLIC_CLIENT_TIMEOUTS is "on" (issue 0022):
// until nginx serves the API, a read can take longer than 12 s and still work. vitest.config.ts turns
// them on for the other tests; this file unsets the variable before the client is loaded, as in a
// deploy that doesn't set it.
vi.stubEnv("NEXT_PUBLIC_CLIENT_TIMEOUTS", undefined);

const { apiClient, authedFetch } = await import("./client");
const { TIMEOUT_MESSAGE } = await import("./errors");

/** A fetch that never answers, and rejects as a real fetch does when its signal aborts. */
function hangUntilAborted(_url: string, init: RequestInit) {
  return new Promise<Response>((_resolve, reject) => {
    init.signal?.addEventListener("abort", () =>
      reject(new DOMException("The operation was aborted.", "AbortError")),
    );
  });
}

function track<T>(promise: Promise<T>) {
  const box: { settled: boolean } = { settled: false };
  promise.then(
    () => {
      box.settled = true;
    },
    () => {
      box.settled = true;
    },
  );
  return box;
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("with the client's time limits off", () => {
  it("never gives up on a call, and sets no timer", async () => {
    fetchMock.mockImplementation(hangUntilAborted);

    const read = track(apiClient.get("/api/v1/leaderboard/students/"));
    const change = track(apiClient.post("/api/v1/dashboard/ig/create/", {}));
    const upload = track(
      authedFetch("/api/v1/dashboard/profile/cover/", {
        method: "POST",
        body: new FormData(),
      }),
    );
    await vi.advanceTimersByTimeAsync(600_000);

    expect(read.settled).toBe(false);
    expect(change.settled).toBe(false);
    expect(upload.settled).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("still reads a JSON answer", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ hasError: false, response: { rank: 3 } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    expect(await apiClient.get("/api/v1/leaderboard/students/")).toEqual({
      rank: 3,
    });
  });

  it("still names a gateway's 504 a timeout", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("<html>504 Gateway Time-out</html>", { status: 504 }),
    );

    const error = (await apiClient
      .get("/api/v1/leaderboard/students/")
      .catch((caught: unknown) => caught)) as {
      kind?: string;
      message: string;
    };

    expect(error.kind).toBe("timeout");
    expect(error.message).toBe(TIMEOUT_MESSAGE);
  });
});
