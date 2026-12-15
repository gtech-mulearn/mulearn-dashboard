import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ApiError, parseApiError } from "./errors";
import { isClientError, isForbidden, queryRetry } from "./query-retry";

/** How many times a query failing with `error` every time is retried under `retry`. */
function retriesFor(
  retry: (failureCount: number, error: unknown) => boolean,
  error: unknown,
): number {
  let failureCount = 0;
  while (failureCount < 10 && retry(failureCount, error)) failureCount++;
  return failureCount;
}

const timeouts = [
  new ApiError(504, "x", undefined, { kind: "timeout" }),
  parseApiError(504, null),
  parseApiError(503, {
    hasError: true,
    code: "platform.deadline_exceeded",
    message: { general: ["This request took too long and was stopped."] },
  }),
];

describe("queryRetry", () => {
  it.each([3, 2, 1])("retries a timeout once at most, with %i retries", (n) => {
    for (const error of timeouts) {
      expect(retriesFor(queryRetry(n, isForbidden), error)).toBe(1);
    }
  });

  it("never retries a timeout when the rule allows no retries", () => {
    expect(retriesFor(queryRetry(0), timeouts[0])).toBe(0);
  });

  it("keeps the rule's own count for other failures, a 502 among them", () => {
    expect(retriesFor(queryRetry(2), new ApiError(500, "x"))).toBe(2);
    expect(retriesFor(queryRetry(2), parseApiError(502, null))).toBe(2);
    expect(retriesFor(queryRetry(3), parseApiError(502, null))).toBe(3);
    expect(retriesFor(queryRetry(3), new TypeError("Failed to fetch"))).toBe(3);
    // A rule without `skip` retries a 4xx, as leaderboard's `retry: 2` did.
    expect(retriesFor(queryRetry(2), new ApiError(404, "x"))).toBe(2);
  });

  it("skips the statuses `skip` accepts, from any error with a status", () => {
    expect(retriesFor(queryRetry(2, isForbidden), new ApiError(403, "x"))).toBe(
      0,
    );
    expect(retriesFor(queryRetry(2, isForbidden), { status: 403 })).toBe(0);
    expect(retriesFor(queryRetry(2, isForbidden), new ApiError(404, "x"))).toBe(
      2,
    );
    expect(
      retriesFor(queryRetry(3, isClientError), new ApiError(429, "x")),
    ).toBe(0);
    expect(
      retriesFor(queryRetry(3, isClientError), new ApiError(503, "x")),
    ).toBe(3);
  });
});

// Every query's `retry` is false, 0 or 1, or built with queryRetry, so none retries a timeout more
// than once (issue 0022). A rule written by hand would retry it as often as anything else.
describe("query retry rules", () => {
  const SRC = path.resolve(__dirname, "..");
  const RETRY = /\bretry:\s*([^,\n}]+)/g;

  function sourceFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return sourceFiles(full);
      return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
        ? [full]
        : [];
    });
  }

  it("are all built with queryRetry, or retry once at most", () => {
    const handWritten: string[] = [];
    let rules = 0;
    for (const file of sourceFiles(SRC)) {
      const text = readFileSync(file, "utf8");
      for (const match of text.matchAll(RETRY)) {
        rules++;
        const value = match[1].trim();
        const builtHere = value.startsWith("queryRetry(");
        const builtByName =
          /^[A-Za-z_$][\w$]*$/.test(value) &&
          new RegExp(`const ${value} = queryRetry\\(`).test(text);
        if (!builtHere && !builtByName && !/^(false|0|1)$/.test(value)) {
          const line = text.slice(0, match.index).split("\n").length;
          handWritten.push(`${path.relative(SRC, file)}:${line} ${value}`);
        }
      }
    }

    expect(rules).toBeGreaterThan(10);
    expect(handWritten).toEqual([]);
  });
});
