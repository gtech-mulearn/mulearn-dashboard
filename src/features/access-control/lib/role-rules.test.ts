import { describe, expect, it } from "vitest";
import { admins, role } from "../testing/fixtures";
import { canHandOut, noGrantsReason } from "./role-rules";

describe("canHandOut", () => {
  it.each([
    ["an access role", role(), false, true],
    ["the Admins role", admins, true, false],
    ["a label", role({ kind: "label" }), true, false],
    [
      "a system role without role.manage",
      role({ kind: "system" }),
      false,
      false,
    ],
    ["a system role with role.manage", role({ kind: "system" }), true, true],
  ])("%s → %s", (_name, r, manage, want) => {
    expect(canHandOut(r, manage)).toBe(want);
  });
});

describe("noGrantsReason", () => {
  it("names labels and marker roles, and nothing else", () => {
    expect(noGrantsReason(role({ kind: "label", title: "Web" }))).toMatch(
      /^Web is a label/,
    );
    expect(
      noGrantsReason(role({ kind: "system", title: "Student", marks: true })),
    ).toMatch(/^Student only marks accounts/);
    expect(noGrantsReason(role())).toBeNull();
    expect(noGrantsReason(admins)).toBeNull();
  });
});
