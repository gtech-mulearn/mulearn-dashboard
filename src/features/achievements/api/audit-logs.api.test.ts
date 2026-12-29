import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The real gateway runs; only fetch and the mismatch logger are stubbed.
const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  logSchemaMismatch: vi.fn(),
}));
vi.mock("@/api/errors", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/errors")>()),
  logSchemaMismatch: mocks.logSchemaMismatch,
}));

import { fetchAuditLogs } from "./achievements.api";

const entry = {
  id: "a-1",
  achievement_name: "First task",
  action: "ISSUED",
  created_at: "2026-12-27T10:00:00Z",
};

describe("fetchAuditLogs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mocks.fetch);
    mocks.fetch.mockResolvedValue(
      new Response(
        JSON.stringify({
          hasError: false,
          statusCode: 200,
          message: { general: [] },
          response: [entry],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // mulearn-rs crates/achievements serves audit/{muid}/ and no audit/ list.
  it("reads one member's log from audit/{muid}/", async () => {
    await expect(fetchAuditLogs("asha@mulearn")).resolves.toEqual([entry]);
    const [url] = mocks.fetch.mock.calls.at(-1) as [string];
    expect(url).toBe(
      "http://localhost:8000/api/v1/dashboard/achievement/audit/asha@mulearn/",
    );
  });
});
