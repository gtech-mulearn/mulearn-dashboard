import { describe, expect, it } from "vitest";
import { auditEntry } from "../testing/fixtures";
import { AUDIT_ACTIONS, actorName, describeAudit } from "./describe-audit";

describe("describeAudit", () => {
  it.each([
    ["role.create", "Created Content Reviewer"],
    ["role.update", "Changed Content Reviewer"],
    ["role.delete", "Deleted Content Reviewer"],
    ["role.grants", "Changed what Content Reviewer allows"],
    ["link.create", "Gave Content Reviewer to Ravi Menon"],
    ["link.revoke", "Took Content Reviewer back from Ravi Menon"],
    ["seed", "Filled the grant tables from the code"],
    ["sync", "Added grants for new permissions"],
    ["break_glass", "Gave Content Reviewer to Ravi Menon from the server"],
    ["something.new", "something.new"],
  ])("%s", (action, sentence) => {
    expect(describeAudit(auditEntry({ action }))).toBe(sentence);
  });

  it("names the permission of a direct grant from after, then before", () => {
    expect(
      describeAudit(
        auditEntry({
          action: "grant.create",
          role: null,
          after: { permission: "voucher.create" },
        }),
      ),
    ).toBe("Gave voucher.create to Ravi Menon");
    expect(
      describeAudit(
        auditEntry({
          action: "grant.delete",
          role: null,
          before: { permission: "voucher.create" },
          after: null,
        }),
      ),
    ).toBe("Took voucher.create back from Ravi Menon");
    expect(
      describeAudit(
        auditEntry({
          action: "grant.delete",
          after: { permission: 4 },
          before: "x",
        }),
      ),
    ).toBe("Took a permission back from Ravi Menon");
  });

  it("marks an undo and survives a missing role or person", () => {
    expect(describeAudit(auditEntry({ undoes: "a-0" }))).toBe(
      "Undid: Gave Content Reviewer to Ravi Menon",
    );
    expect(describeAudit(auditEntry({ role: null, user: null }))).toBe(
      "Gave a role to someone",
    );
  });

  it("offers a filter for every write action", () => {
    expect(AUDIT_ACTIONS.map((a) => a.value)).toEqual([
      "role.create",
      "role.update",
      "role.delete",
      "role.grants",
      "link.create",
      "link.revoke",
      "grant.create",
      "grant.delete",
    ]);
  });
});

describe("actorName", () => {
  it("names the actor, or the server when there is none", () => {
    expect(actorName(auditEntry())).toBe("Asha Rao");
    expect(actorName(auditEntry({ actor: null }))).toBe("The server");
  });
});
