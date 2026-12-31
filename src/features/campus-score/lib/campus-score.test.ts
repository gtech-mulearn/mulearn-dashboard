import { describe, expect, it } from "vitest";
import { ApiError } from "@/api/errors";
import { submissionFormSchema } from "../schemas";
import { describeLog } from "./describe-log";
import { getFieldErrors } from "./field-errors";
import { applyPrefill, toFormValues, toPayload } from "./submission-form";

const form = (details = {}, rest = {}) => {
  const empty = toFormValues();
  return {
    ...empty,
    title: " React session ",
    ...rest,
    details: { ...empty.details, ...details },
  };
};
const fail = (message: unknown, status = 400) =>
  new ApiError(status, "x", { hasError: true, message });

describe("toPayload", () => {
  it("sends only the type's own keys, and no members for LC", () => {
    const body = toPayload("LC", form({ program_type: "LC_SESSION" }));
    expect(body).not.toHaveProperty("members");
    expect(body.title).toBe("React session");
    expect(Object.keys(body.details)).not.toContain("theme");
    expect(Object.keys(body.details)).not.toContain("ig");
  });

  it("clears text with null but lists with [] (the backend refuses null lists)", () => {
    const lc = toPayload("LC", form({ program_type: "LC_SESSION" })).details;
    expect(lc).toMatchObject({ topic: null, proof_types: [] });
    expect(toPayload("MUMENT", form()).details).toMatchObject({
      theme: null,
      ig_ids: [],
    });
  });

  it("drops the old link when the program type changes", () => {
    const links = { circle_meeting_id: "m1", event_id: "e1" };
    expect(
      toPayload("LC", form({ program_type: "WORKSHOP", ...links })).details,
    ).toMatchObject({ circle_meeting_id: null, event_id: "e1" });
    expect(
      toPayload("LC", form({ program_type: "LC_SESSION", ...links })).details,
    ).toMatchObject({ circle_meeting_id: "m1", event_id: null });
  });

  it("sends numbers as numbers and keeps 0", () => {
    expect(
      toPayload("MUMENT", form({ project_count: "0" })).details,
    ).toMatchObject({ project_count: 0 });
  });

  it("strips read-only member fields; contribution_type is IP only", () => {
    const members = [
      {
        muid: "anu@mulearn",
        full_name: "Anu",
        user_type: "LEAD",
        contribution_type: "",
      },
    ];
    expect(toPayload("IP", form({}, { members })).members).toEqual([
      { muid: "anu@mulearn", user_type: "LEAD", contribution_type: null },
    ]);
    expect(toPayload("CVP", form({}, { members })).members).toEqual([
      { muid: "anu@mulearn", user_type: "LEAD" },
    ]);
  });
});

describe("applyPrefill", () => {
  const a = {
    title: "A",
    description: "About A",
    details: { circle_meeting_id: "a", topic: "A", participant_count: 24 },
  };
  const b = {
    title: "B",
    description: null,
    details: { circle_meeting_id: "b", topic: "B", participant_count: null },
  };

  it("leaves nothing of the first pick after a second one", () => {
    const first = applyPrefill(toFormValues(), a, null);
    expect(first.details.participant_count).toBe("24");
    const second = applyPrefill(first, b, a);
    expect(second).toMatchObject({ title: "B", description: "" });
    expect(second.details).toMatchObject({
      circle_meeting_id: "b",
      topic: "B",
      participant_count: "",
    });
  });

  it("keeps what the Lead wrote", () => {
    const first = applyPrefill(toFormValues(), a, null);
    first.title = "My title";
    first.details.participant_count = "30";
    first.details.proof_types = ["PHOTOS"];
    const second = applyPrefill(first, b, a);
    expect(second.title).toBe("My title");
    expect(second.details.participant_count).toBe("30");
    expect(second.details.proof_types).toEqual(["PHOTOS"]);
  });
});

describe("getFieldErrors", () => {
  it("reads string errors (submit) and list errors (create)", () => {
    expect(
      getFieldErrors(
        fail({
          general: ["Complete the submission before submitting."],
          drive_url: "This field is required.",
          details: { start_date: ["Bad date."] },
          members: ["Add at least one CORE_TEAM member.", "Add one more."],
        }),
      ),
    ).toEqual([
      { path: "drive_url", message: "This field is required." },
      { path: "details.start_date", message: "Bad date." },
      {
        path: "members",
        message: "Add at least one CORE_TEAM member. Add one more.",
      },
    ]);
  });

  it("maps member row errors by index and skips the rows that are fine", () => {
    expect(
      getFieldErrors(
        fail({ general: [], members: [{}, { user_type: ["Not valid."] }] }),
      ),
    ).toEqual([{ path: "members.1.user_type", message: "Not valid." }]);
  });

  it("puts a 409's top-level detail key under details", () => {
    expect(
      getFieldErrors(fail({ general: ["Gone."], event_id: ["Gone."] }, 409)),
    ).toEqual([{ path: "details.event_id", message: "Gone." }]);
  });

  it("returns nothing for other errors", () => {
    expect(getFieldErrors(new Error("offline"))).toEqual([]);
    expect(
      getFieldErrors(fail({ general: ["No."], error_code: "X" }, 404)),
    ).toEqual([]);
  });
});

describe("submissionFormSchema", () => {
  const paths = (
    type: Parameters<typeof submissionFormSchema>[0],
    values: ReturnType<typeof form>,
  ) =>
    submissionFormSchema(type)
      .safeParse(values)
      .error?.issues.map((i) => i.path.join(".")) ?? [];

  it("lets a half-filled draft through but needs the create-time keys", () => {
    expect(paths("MUMENT", form())).toEqual([]);
    expect(paths("LC", form())).toEqual(["details.program_type"]);
    expect(paths("IP", form())).toEqual(["details.ig_id"]);
  });

  it("refuses a non-http link and an end before the start", () => {
    expect(
      paths("CVP", form({}, { drive_url: "javascript:alert(1)" })),
    ).toEqual(["drive_url"]);
    expect(
      paths(
        "MUMENT",
        form({ start_date: "2026-12-02", end_date: "2026-12-01" }),
      ),
    ).toEqual(["details.end_date"]);
  });
});

describe("describeLog", () => {
  const log = (over: object) =>
    describeLog({
      id: "1",
      action_type: "CVP_TASK_MANAGE",
      entity_name: "campus_cvp_task",
      entity_id: "t",
      old_data: null,
      new_data: null,
      remarks: null,
      actor: null,
      created_at: "2026-12-31T06:00:58Z",
      ...over,
    });

  it("names a created and a deleted task instead of listing fields", () => {
    expect(
      log({
        new_data: { title: "Trees", status: "DRAFT" },
        remarks: "created",
      }),
    ).toEqual(["Created: Trees"]);
    expect(
      log({
        old_data: { deleted_at: null },
        new_data: { deleted_at: "2026-12-31" },
        remarks: "deleted",
      }),
    ).toEqual(["Deleted"]);
  });

  it("shows each changed field, with readable statuses", () => {
    expect(
      log({
        old_data: { title: "A", status: "DRAFT" },
        new_data: { title: "B", status: "ACTIVE" },
        remarks: "updated",
      }),
    ).toEqual(["Title: A → B", "Status: Draft → Active"]);
    expect(
      log({
        entity_name: "campus_submission",
        old_data: { status: "APPROVED" },
        new_data: { status: "REVOKED" },
      }),
    ).toEqual(["Status: Approved → Revoked"]);
  });
});
