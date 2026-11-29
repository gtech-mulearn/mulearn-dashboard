import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const logger = vi.hoisted(() => ({ logError: vi.fn() }));
vi.mock("@/lib/error-handling/error-logging.service", () => ({
  errorLogger: logger,
}));

import { logSchemaMismatch } from "./errors";

const schema = z.object({
  email: z.string().email(),
  profile: z.object({ phone: z.string() }),
  karma: z.number(),
});

const issuesFor = (value: unknown) => {
  const parsed = schema.safeParse(value);
  if (parsed.success) throw new Error("expected a mismatch");
  return parsed.error.issues;
};

const BAD = {
  email: "jane-at-example",
  profile: { phone: 9876543210 },
  karma: "lots",
};

beforeEach(() => {
  logger.logError.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("logSchemaMismatch reporting", () => {
  it("reports a sampled mismatch with the endpoint and field paths, never values", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.05);

    logSchemaMismatch(
      "/api/v1/dashboard/profile/jane@mulearn/?token=abc (server)",
      issuesFor(BAD),
    );

    expect(logger.logError).toHaveBeenCalledTimes(1);
    const [error, context] = logger.logError.mock.calls[0];
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe(
      "API schema mismatch: /api/v1/dashboard/profile/:id/ (server)",
    );
    expect(context).toEqual({
      endpoint: "/api/v1/dashboard/profile/:id/ (server)",
      fields: ["email", "profile.phone", "karma"],
    });
    const text = JSON.stringify([error.message, context]);
    for (const value of ["jane", "9876543210", "lots", "abc"]) {
      expect(text).not.toContain(value);
    }
  });

  it("skips 90% of mismatches", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.1);

    logSchemaMismatch("/api/v1/x/", issuesFor(BAD));

    expect(logger.logError).not.toHaveBeenCalled();
  });

  it("reports a root-level mismatch as '(root)'", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);

    logSchemaMismatch("/api/v1/x/", z.object({}).safeParse(null).error?.issues);

    expect(logger.logError.mock.calls[0][1]).toEqual({
      endpoint: "/api/v1/x/",
      fields: ["(root)"],
    });
  });

  it("tolerates issues that aren't a zod issue list", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);

    logSchemaMismatch("/api/v1/x/", "not a list");

    expect(logger.logError.mock.calls[0][1]).toEqual({
      endpoint: "/api/v1/x/",
      fields: [],
    });
  });

  it("collapses array indices and record keys to '*', so one drift is one path", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const rows = z.array(z.object({ karma: z.number() }));
    const byUser = z.record(z.string(), z.object({ phone: z.string() }));

    logSchemaMismatch("/api/v1/x/", [
      ...(rows.safeParse(Array.from({ length: 100 }, () => ({ karma: "x" })))
        .error?.issues ?? []),
      ...(byUser.safeParse({ "jane@example.org": { phone: 1 } }).error
        ?.issues ?? []),
    ]);

    const context = logger.logError.mock.calls[0][1];
    expect(context.fields).toEqual(["*.karma", "*.phone"]);
    expect(JSON.stringify(context)).not.toContain("jane");
  });
});
