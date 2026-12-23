import { describe, expect, it } from "vitest";
import {
  ReviewActionSchema,
  TASK_VERIFICATION_SOURCES,
  TaskVerificationItemSchema,
} from "./task-verification.schema";

describe("ReviewActionSchema", () => {
  it("accepts a change request with a reason", () => {
    expect(
      ReviewActionSchema.parse({ action: "request_changes", reason: "x" }),
    ).toEqual({ action: "request_changes", reason: "x" });
  });

  it("requires a reason to request changes or reject", () => {
    expect(
      ReviewActionSchema.safeParse({ action: "request_changes" }).success,
    ).toBe(false);
    expect(
      ReviewActionSchema.safeParse({ action: "reject", reason: "   " }).success,
    ).toBe(false);
  });

  it("approves without a reason and accepts optional admin-only overrides", () => {
    expect(ReviewActionSchema.safeParse({ action: "approve" }).success).toBe(
      true,
    );
    expect(
      ReviewActionSchema.parse({
        action: "approve",
        usage_count: 3,
        variable_karma: true,
        bonus_karma: 50,
        bonus_time: "2026-12-31T18:30:00Z",
      }),
    ).toMatchObject({
      action: "approve",
      usage_count: 3,
      variable_karma: true,
      bonus_karma: 50,
    });
  });

  it("rejects invalid admin-only overrides", () => {
    expect(
      ReviewActionSchema.safeParse({ action: "approve", usage_count: 0 })
        .success,
    ).toBe(false);
    expect(
      ReviewActionSchema.safeParse({ action: "approve", bonus_karma: -5 })
        .success,
    ).toBe(false);
  });
});

describe("TaskVerificationItemSchema", () => {
  it("reads changes_requested, ig code/category, and audit metadata", () => {
    const parsed = TaskVerificationItemSchema.safeParse({
      id: "t1",
      title: "Build a CLI",
      hashtag: "#cli",
      approval_status: "changes_requested",
      rejection_reason: "Add examples.",
      ig: {
        id: "ig-1",
        name: "Web Development",
        code: "WEBDEV",
        category: "coder",
      },
      reviewed_by: "Cluster Lead",
      reviewed_at: "2026-12-15T10:30:00Z",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.approval_status).toBe("changes_requested");
      expect(parsed.data.ig?.code).toBe("WEBDEV");
      expect(parsed.data.ig?.category).toBe("coder");
      expect(parsed.data.rejection_reason).toBe("Add examples.");
    }
  });

  it("supports ig_lead and admin verification sources", () => {
    expect(TASK_VERIFICATION_SOURCES).toContain("ig_lead");
    expect(TASK_VERIFICATION_SOURCES).toContain("admin");
  });
});
