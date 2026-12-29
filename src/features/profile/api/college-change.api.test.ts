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

import { editCollege } from "./profile.api";

function respondWith(message: string, response: unknown) {
  mocks.fetch.mockResolvedValueOnce(
    new Response(
      JSON.stringify({
        hasError: false,
        statusCode: 200,
        message: { general: [message] },
        response,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ),
  );
}

// Answers of mulearn-rs crates/catalog/src/college_change.rs (ADR 0028).
describe("editCollege", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mocks.fetch);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reports a move that waits for the campus, with the backend's text", async () => {
    const text =
      "College updated successfully to CET. Department remains CSE. It waits for the campus to approve it.";
    respondWith(text, {
      org_id: "o-2",
      org_title: "CET",
      department_id: "d-1",
      department_title: "CSE",
      action: "Updated",
      verified: false,
    });
    await expect(editCollege("o-2", "d-1")).resolves.toEqual({
      pending: true,
      message: text,
    });
    const [url, init] = mocks.fetch.mock.calls.at(-1) as [string, RequestInit];
    expect(url).toBe(
      "http://localhost:8000/api/v1/dashboard/college/change-college/",
    );
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(String(init.body))).toEqual({
      org_id: "o-2",
      department_id: "d-1",
    });
  });

  it("is not pending for a verified change or Django's answer without verified", async () => {
    respondWith("College updated successfully to CET", {
      org_id: "o-1",
      verified: true,
    });
    expect((await editCollege("o-1", "")).pending).toBe(false);
    respondWith("College updated successfully to CET", { org_id: "o-1" });
    expect((await editCollege("o-1", "")).pending).toBe(false);
  });
});
