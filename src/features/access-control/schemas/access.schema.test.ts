import { describe, expect, it } from "vitest";
import {
  auditEntry,
  catalogue,
  checkResult,
  directGrant,
  holder,
  pagination,
  permissionDetail,
  personAccess,
  role,
  roleDetail,
  webGroup,
} from "../testing/fixtures";
import {
  AssignFormSchema,
  AuditPageSchema,
  CatalogueSchema,
  CheckResultSchema,
  CreateRoleFormSchema,
  DirectGrantFormSchema,
  GrantCreatedSchema,
  GrantsPreviewSchema,
  GrantsSavedSchema,
  HolderPageSchema,
  isFuture,
  LinkCreatedSchema,
  MyAccessSchema,
  PermissionDetailSchema,
  PersonAccessSchema,
  RoleDetailSchema,
  RoleListSchema,
  RoleSavedSchema,
  UndoneSchema,
} from "./access.schema";

// Every response shape in roles-editor-api.md, "Response shapes".
describe("response shapes", () => {
  it.each([
    ["catalogue", CatalogueSchema, catalogue],
    ["roles", RoleListSchema, { roles: [role()] }],
    ["role", RoleDetailSchema, roleDetail()],
    ["role people", HolderPageSchema, { data: [holder], pagination }],
    ["person", PersonAccessSchema, personAccess],
    ["permission", PermissionDetailSchema, permissionDetail],
    ["check", CheckResultSchema, checkResult()],
    ["audit", AuditPageSchema, { data: [auditEntry()], pagination }],
    ["role saved", RoleSavedSchema, { role: role() }],
    [
      "preview",
      GrantsPreviewSchema,
      {
        added: [{ permission: "event.create", scope_rule: "everywhere" }],
        removed: [],
        changed: [
          { permission: "location.view", from: "everywhere", to: "everywhere" },
        ],
        holders: 12,
      },
    ],
    [
      "grants saved",
      GrantsSavedSchema,
      { role: role(), grants: roleDetail().grants },
    ],
    ["link created", LinkCreatedSchema, { link: holder }],
    ["grant created", GrantCreatedSchema, { grant: directGrant }],
    ["undone", UndoneSchema, { entry: auditEntry({ undoes: "a-0" }) }],
    [
      "me",
      MyAccessSchema,
      {
        permissions: [
          { name: "voucher.view", scope: "everywhere" },
          { name: "ig.edit", scope: { igs: ["ig-web"] } },
        ],
      },
    ],
  ])("parses %s", (_name, schema, value) => {
    expect(schema.safeParse(value).success).toBe(true);
  });

  it("reads a scope of interest groups and a direct because", () => {
    const parsed = CheckResultSchema.parse(
      checkResult({ because: [{ direct: "g-2" }], scope: { igs: [webGroup] } }),
    );
    expect(parsed.because[0]).toEqual({ direct: "g-2" });
    expect(parsed.scope).toEqual({ igs: [webGroup] });
  });

  it("refuses a scope that is neither everywhere nor groups", () => {
    expect(
      CheckResultSchema.safeParse(checkResult({ scope: "somewhere" as never }))
        .success,
    ).toBe(false);
  });

  it("reads catalogue name lists given as objects", () => {
    const parsed = CatalogueSchema.parse({
      ...catalogue,
      scope_rules: [{ name: "everywhere", label: "Everywhere" }, "assigned"],
    });
    expect(parsed.scope_rules).toEqual(["everywhere", "assigned"]);
  });

  it("keeps a link's not-held flags when the server sends them", () => {
    const parsed = PersonAccessSchema.parse({
      ...personAccess,
      links: [{ ...personAccess.links[0], state: "held", revoked: true }],
    });
    expect(parsed.links[0].revoked).toBe(true);
  });

  it("allows a break-glass entry with no actor", () => {
    expect(
      AuditPageSchema.safeParse({
        data: [auditEntry({ actor: null, action: "break_glass" })],
        pagination,
      }).success,
    ).toBe(true);
  });

  it("fails a role missing read_only", () => {
    const { read_only: _gone, ...rest } = role();
    expect(RoleListSchema.safeParse({ roles: [rest] }).success).toBe(false);
  });
});

describe("isFuture", () => {
  const now = new Date("2026-12-27T12:00:00Z");
  it("is true only for a later, readable time", () => {
    expect(isFuture("2026-12-28T00:00:00Z", now)).toBe(true);
    expect(isFuture("2026-12-27T11:59:00Z", now)).toBe(false);
    expect(isFuture("2026-12-27T12:00:00Z", now)).toBe(false);
    expect(isFuture("not a date", now)).toBe(false);
  });
});

describe("forms", () => {
  it("a role needs a name of at most 75 characters and a scope kind", () => {
    expect(
      CreateRoleFormSchema.safeParse({
        title: " ",
        description: "",
        scope_kind: "none",
      }).success,
    ).toBe(false);
    expect(
      CreateRoleFormSchema.safeParse({
        title: "x".repeat(76),
        description: "",
        scope_kind: "none",
      }).success,
    ).toBe(false);
    expect(
      CreateRoleFormSchema.safeParse({
        title: "Reviewer",
        description: "",
        scope_kind: "",
      }).success,
    ).toBe(false);
    expect(
      CreateRoleFormSchema.safeParse({
        title: "x".repeat(75),
        description: "d".repeat(300),
        scope_kind: "campus",
      }).success,
    ).toBe(true);
  });

  it("an assignment needs a person, and a group only when the role needs one", () => {
    expect(
      AssignFormSchema.safeParse({ user_id: "", needs_ig: false }).success,
    ).toBe(false);
    const noGroup = AssignFormSchema.safeParse({
      user_id: "u",
      needs_ig: true,
    });
    expect(noGroup.success).toBe(false);
    expect(noGroup.error?.issues[0].path).toEqual(["ig_id"]);
    expect(
      AssignFormSchema.safeParse({ user_id: "u", ig_id: "ig", needs_ig: true })
        .success,
    ).toBe(true);
    expect(
      AssignFormSchema.safeParse({ user_id: "u", needs_ig: false }).success,
    ).toBe(true);
  });

  it("an assignment's end must be in the future", () => {
    expect(
      AssignFormSchema.safeParse({
        user_id: "u",
        needs_ig: false,
        expires_at: "2000-01-01T00:00",
      }).success,
    ).toBe(false);
    expect(
      AssignFormSchema.safeParse({
        user_id: "u",
        needs_ig: false,
        expires_at: "2999-01-01T00:00",
      }).success,
    ).toBe(true);
  });

  const grant = {
    permission: "voucher.create",
    scope_rule: "everywhere",
    reason: "Karma drive",
  };

  it("a direct grant needs a reason of 1 to 300 characters", () => {
    expect(DirectGrantFormSchema.safeParse(grant).success).toBe(true);
    const blank = DirectGrantFormSchema.safeParse({ ...grant, reason: "   " });
    expect(blank.success).toBe(false);
    expect(blank.error?.issues[0].path).toEqual(["reason"]);
    expect(
      DirectGrantFormSchema.safeParse({ ...grant, reason: "r".repeat(301) })
        .success,
    ).toBe(false);
    expect(
      DirectGrantFormSchema.safeParse({ ...grant, reason: "r".repeat(300) })
        .success,
    ).toBe(true);
  });

  it("an assigned direct grant needs an interest group", () => {
    expect(
      DirectGrantFormSchema.safeParse({ ...grant, scope_rule: "assigned" })
        .success,
    ).toBe(false);
    expect(
      DirectGrantFormSchema.safeParse({
        ...grant,
        scope_rule: "assigned",
        ig_id: "ig",
      }).success,
    ).toBe(true);
  });

  it("a direct grant's end must be in the future", () => {
    expect(
      DirectGrantFormSchema.safeParse({
        ...grant,
        expires_at: "2000-01-01T00:00",
      }).success,
    ).toBe(false);
  });
});
