import { describe, expect, it } from "vitest";
import {
  IgTaskCreateResponseSchema,
  IgTaskDeleteResponseSchema,
  IgTaskFormSchema,
  IgTaskListResponseSchema,
  LeadIgListResponseSchema,
  TaskHistoryListResponseSchema,
  toIgTaskPayload,
} from "./ig-tasks.schema";

describe("LeadIgListResponseSchema", () => {
  it("parses assigned IG lead list response", () => {
    const parsed = LeadIgListResponseSchema.safeParse({
      hasError: false,
      statusCode: 200,
      message: { general: [] },
      response: {
        data: [
          {
            id: "ig-1",
            name: "Web Development",
            code: "WEBDEV",
            category: "coder",
            status: "active",
            created_by: "Admin User",
            created_at: "2026-01-10T08:00:00Z",
          },
        ],
        pagination: {
          count: 1,
          totalPages: 1,
          isNext: false,
          isPrev: false,
          nextPage: null,
        },
      },
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.response.data[0].code).toBe("WEBDEV");
    }
  });
});

describe("IgTaskListResponseSchema", () => {
  it("parses IG task items including review feedback and skills", () => {
    const parsed = IgTaskListResponseSchema.safeParse({
      hasError: false,
      statusCode: 200,
      message: { general: [] },
      response: {
        data: [
          {
            id: "t-1",
            hashtag: "#webdev-rest-api",
            title: "Build a REST API with Django",
            karma: 200,
            active: false,
            usage_count: 1,
            ig: "Web Development",
            ig_id: "ig-1",
            approval_status: "changes_requested",
            rejection_reason: "Add submission instructions.",
            reviewed_by: "Cluster Lead",
            reviewed_at: "2026-12-15T10:30:00Z",
            skills: [{ id: "s-1", name: "Django", code: "DJANGO" }],
          },
        ],
        pagination: {
          count: 1,
          totalPages: 1,
          isNext: false,
          isPrev: false,
          nextPage: null,
        },
      },
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.response.data[0].approval_status).toBe(
        "changes_requested",
      );
      expect(parsed.data.response.data[0].skills).toHaveLength(1);
    }
  });
});

describe("IgTaskFormSchema & toIgTaskPayload", () => {
  it("validates required fields and normalizes hashtag without admin-locked fields", () => {
    const parsed = IgTaskFormSchema.parse({
      title: "  Build a REST API  ",
      hashtag: "webdev-rest-api",
      ig: "ig-1",
      type: "type-1",
      karma: "100",
      description: "  CRUD API with tests  ",
      level: "",
      channel: null,
      discord_link: "",
      skill_ids: ["s-1"],
    });

    const payload = toIgTaskPayload(parsed);
    expect(payload).toEqual({
      title: "Build a REST API",
      hashtag: "#webdev-rest-api",
      ig: "ig-1",
      type: "type-1",
      karma: 100,
      description: "CRUD API with tests",
      level: null,
      channel: null,
      discord_link: null,
      skill_ids: ["s-1"],
    });
    expect("usage_count" in payload).toBe(false);
    expect("variable_karma" in payload).toBe(false);
    expect("bonus_karma" in payload).toBe(false);
    expect("bonus_time" in payload).toBe(false);
    expect("active" in payload).toBe(false);
  });

  it("rejects empty hashtag, karma < 1, invalid URL, and title > 75 chars", () => {
    expect(
      IgTaskFormSchema.safeParse({
        title: "x".repeat(76),
        hashtag: "#",
        ig: "ig-1",
        type: "type-1",
        karma: 0,
        discord_link: "not-a-url",
      }).success,
    ).toBe(false);
  });
});

describe("Mutation & history response schemas", () => {
  it("parses create and soft-delete responses", () => {
    expect(
      IgTaskCreateResponseSchema.safeParse({
        hasError: false,
        statusCode: 200,
        message: { general: ["Task submitted for verification."] },
        response: {
          id: "t-1",
          hashtag: "#webdev-rest-api",
          title: "Build a REST API",
          approval_status: "pending",
          active: false,
        },
      }).success,
    ).toBe(true);

    expect(
      IgTaskDeleteResponseSchema.safeParse({
        hasError: false,
        statusCode: 200,
        message: { general: ["Task deleted successfully."] },
        response: {
          task_id: "t-1",
          deleted_by: "IG Lead Name",
          deleted_at: "2026-12-15T12:00:00Z",
        },
      }).success,
    ).toBe(true);
  });

  it("parses audit history entries", () => {
    const parsed = TaskHistoryListResponseSchema.safeParse({
      hasError: false,
      statusCode: 200,
      message: { general: [] },
      response: {
        data: [
          {
            id: "h-1",
            action_type: "TASK_REVIEW",
            actor: { id: "u-1", full_name: "Cluster Lead" },
            old_data: { approval_status: "pending", active: false },
            new_data: {
              approval_status: "changes_requested",
              active: false,
              rejection_reason: "Clarify submission instructions.",
            },
            remarks: "Clarify submission instructions.",
            created_at: "2026-12-15T10:30:00Z",
          },
        ],
        pagination: {
          count: 1,
          totalPages: 1,
          isNext: false,
          isPrev: false,
          nextPage: null,
        },
      },
    });
    expect(parsed.success).toBe(true);
  });
});
