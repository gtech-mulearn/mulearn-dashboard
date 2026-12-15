import { describe, expect, it } from "vitest";
import { ApiError } from "@/api";
import { parseApiError } from "@/api/errors";
import { makeQueryClient } from "./providers";

type Retry = (failureCount: number, error: unknown) => boolean;

function queryRetry(): Retry {
  return makeQueryClient().getDefaultOptions().queries?.retry as Retry;
}

/** How many times a query failing with `error` every time is retried. */
function retriesFor(error: unknown): number {
  const retry = queryRetry();
  let failureCount = 0;
  while (failureCount < 10 && retry(failureCount, error)) failureCount++;
  return failureCount;
}

describe("the query retry rule", () => {
  it("retries a timeout at most once", () => {
    const clientTimeout = new ApiError(504, "x", undefined, {
      kind: "timeout",
    });

    expect(retriesFor(clientTimeout)).toBe(1);
    expect(retriesFor(parseApiError(504, null))).toBe(1);
  });

  it("retries a 502 three times, as before: it comes at once, during a restart", () => {
    expect(retriesFor(parseApiError(502, null))).toBe(3);
  });

  it("retries the backend's deadline stop once, as a timeout", () => {
    const stopped = parseApiError(503, {
      hasError: true,
      code: "platform.deadline_exceeded",
      message: { general: ["This request took too long and was stopped."] },
    });

    expect(retriesFor(stopped)).toBe(1);
  });

  it("keeps up to three retries for other server errors", () => {
    expect(retriesFor(new ApiError(500, "x"))).toBe(3);
    expect(retriesFor(new ApiError(503, "x"))).toBe(3);
    expect(retriesFor(new TypeError("Failed to fetch"))).toBe(3);
  });

  it("never retries a 4xx", () => {
    expect(retriesFor(new ApiError(400, "x"))).toBe(0);
    expect(retriesFor(new ApiError(404, "x"))).toBe(0);
    expect(
      retriesFor(new ApiError(429, "x", undefined, { kind: "rate_limited" })),
    ).toBe(0);
  });

  it("leaves mutations without retries of their own", () => {
    expect(makeQueryClient().getDefaultOptions().mutations?.retry).toBe(
      undefined,
    );
  });
});
