import { describe, expect, it } from "vitest";
import type { TaskVerificationItem } from "../../schemas/task-verification.schema";
import { getSubmitterLabel } from "./task-verification-table";

const baseTask: TaskVerificationItem = {
  id: "task-1",
  title: "Build a REST API",
  hashtag: "#rest-api",
  karma: 100,
  approval_status: "pending",
  ig: {
    id: "ig-1",
    name: "Web Development",
    code: "WEBDEV",
    category: "coder",
  },
  company_name: null,
};

describe("getSubmitterLabel", () => {
  it("falls back to Mentor (not IG Task) when source fields are missing and ig.name is present", () => {
    expect(getSubmitterLabel(baseTask)).toBe("Mentor");
    expect(getSubmitterLabel({ ...baseTask, company_name: "   " })).toBe(
      "Mentor",
    );
  });

  it("falls back to Company when source fields are missing and company_name is set", () => {
    expect(getSubmitterLabel({ ...baseTask, company_name: "Acme Corp" })).toBe(
      "Company",
    );
  });

  it("uses explicit source or submission_source when provided", () => {
    expect(getSubmitterLabel({ ...baseTask, source: "ig_lead" })).toBe(
      "IG Lead",
    );
    expect(getSubmitterLabel({ ...baseTask, submission_source: "ADMIN" })).toBe(
      "Admin",
    );
    expect(getSubmitterLabel({ ...baseTask, source: "mentor" })).toBe("Mentor");
  });

  it("uses activeSource filter when backend omits source fields", () => {
    expect(getSubmitterLabel(baseTask, "ig_lead")).toBe("IG Lead");
    expect(getSubmitterLabel(baseTask, "company")).toBe("Company");
  });

  it("ignores prototype keys on source fields", () => {
    expect(getSubmitterLabel({ ...baseTask, source: "constructor" })).toBe(
      "Mentor",
    );
    expect(getSubmitterLabel({ ...baseTask, source: "toString" })).toBe(
      "Mentor",
    );
  });
});
