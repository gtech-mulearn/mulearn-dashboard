import { describe, expect, it } from "vitest";
import { admins, role } from "../testing/fixtures";
import { filterRoles, roleFilterOptions } from "./role-filter";

const roles = [
  admins,
  role(),
  role({ id: "r-student", key: "student", title: "Student", kind: "label" }),
];

describe("filterRoles", () => {
  it("filters by kind and searches title and key", () => {
    expect(filterRoles(roles, "all", "").length).toBe(3);
    expect(filterRoles(roles, "system", "").map((r) => r.id)).toEqual([
      "r-admins",
    ]);
    expect(filterRoles(roles, "label", "").map((r) => r.id)).toEqual([
      "r-student",
    ]);
    expect(filterRoles(roles, "all", "REVIEW").map((r) => r.id)).toEqual([
      "r-reviewer",
    ]);
    expect(filterRoles(roles, "all", "content_rev").length).toBe(1);
    expect(filterRoles(roles, "access", "admin")).toEqual([]);
  });
});

describe("roleFilterOptions", () => {
  it("counts each kind", () => {
    expect(roleFilterOptions(roles).map((o) => o.label)).toEqual([
      "All · 3",
      "System · 1",
      "Access · 1",
      "Labels · 1",
    ]);
  });
});
