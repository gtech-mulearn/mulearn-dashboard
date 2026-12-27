/**
 * Contract-shaped sample data for the access control tests. Made-up people
 * and groups only.
 *
 * 📍 src/features/access-control/testing/fixtures.ts
 */

import type {
  AuditEntry,
  Catalogue,
  CheckResult,
  DirectGrant,
  Holder,
  PermissionDetail,
  PersonAccess,
  Role,
  RoleDetail,
} from "../schemas/access.schema";

export const asha = {
  id: "u-asha",
  muid: "asha@mulearn",
  full_name: "Asha Rao",
};
export const ravi = {
  id: "u-ravi",
  muid: "ravi@mulearn",
  full_name: "Ravi Menon",
};
export const webGroup = { id: "ig-web", code: "WEB", name: "Web Development" };

export function role(overrides: Partial<Role> = {}): Role {
  return {
    id: "r-reviewer",
    key: "content_reviewer",
    title: "Content Reviewer",
    description: null,
    kind: "access",
    scope_kind: "none",
    locked: false,
    read_only: false,
    marks: false,
    holders: 0,
    grants: 1,
    created_at: "2026-12-01T10:00:00Z",
    ...overrides,
  };
}

export const admins = role({
  id: "r-admins",
  key: "admins",
  title: "Admins",
  kind: "system",
  locked: true,
  read_only: true,
  holders: 2,
  grants: 3,
});

export const catalogue: Catalogue = {
  permissions: [
    {
      name: "location.view",
      area: "location",
      label: "See countries, states, zones and districts",
      sensitive: false,
      scopes: ["none"],
    },
    {
      name: "location.edit",
      area: "location",
      label: "Edit countries, states, zones and districts",
      sensitive: false,
      scopes: ["none"],
    },
    {
      name: "event.create",
      area: "event",
      label: "Create events",
      sensitive: false,
      scopes: ["none", "ig", "campus"],
    },
    {
      name: "voucher.create",
      area: "voucher",
      label: "Issue karma vouchers",
      sensitive: true,
      scopes: ["none"],
    },
  ],
  bundles: [
    {
      name: "location.manage",
      label: "Location admin",
      actions: ["location.view", "location.edit"],
    },
  ],
  scope_rules: [
    "everywhere",
    "assigned",
    "own_campus",
    "own_zone",
    "own_district",
  ],
  scope_kinds: ["none", "ig", "ig_campus", "campus", "zone", "district"],
  role_kinds: ["access", "label", "system"],
};

export function roleDetail(overrides: Partial<RoleDetail> = {}): RoleDetail {
  return {
    role: role(),
    grants: [
      {
        permission: "location.view",
        scope_rule: "everywhere",
        created_by: asha,
        created_at: "2026-12-01T10:00:00Z",
      },
    ],
    allowed: {
      "location.view": ["everywhere"],
      "location.edit": ["everywhere"],
      "event.create": ["everywhere"],
      "voucher.create": ["everywhere"],
    },
    ...overrides,
  };
}

export const holder: Holder = {
  link_id: "l-1",
  user: ravi,
  ig: null,
  assigned_by: asha,
  created_at: "2026-12-20T08:00:00Z",
  expires_at: null,
};

export const directGrant: DirectGrant = {
  id: "g-1",
  permission: "voucher.create",
  scope_rule: "everywhere",
  ig: null,
  reason: "Runs the December karma drive",
  expires_at: "2027-01-31T00:00:00Z",
  expired: false,
  created_by: asha,
  created_at: "2026-12-26T09:00:00Z",
};

export const personAccess: PersonAccess = {
  user: ravi,
  links: [
    {
      link_id: "l-1",
      role: {
        id: "r-reviewer",
        title: "Content Reviewer",
        key: "content_reviewer",
        kind: "access",
      },
      ig: null,
      state: "held",
      assigned_by: asha,
      created_at: "2026-12-20T08:00:00Z",
      expires_at: null,
      revoked_at: null,
    },
  ],
  direct: [directGrant],
  effective: [
    {
      permission: "location.view",
      scope: "everywhere",
      because: [
        {
          role: {
            id: "r-reviewer",
            title: "Content Reviewer",
            key: "content_reviewer",
            kind: "access",
          },
          link_id: "l-1",
        },
      ],
    },
    {
      permission: "voucher.create",
      scope: "everywhere",
      because: [{ direct: "g-1" }],
    },
  ],
};

export const permissionDetail: PermissionDetail = {
  permission: catalogue.permissions[3],
  roles: [
    {
      role: { id: "r-admins", title: "Admins", key: "admins", kind: "system" },
      scope_rule: "everywhere",
      holders: 2,
    },
  ],
  direct: [
    {
      id: "g-1",
      user: ravi,
      scope_rule: "everywhere",
      ig: null,
      reason: "Runs the December karma drive",
      expires_at: null,
    },
  ],
};

export function checkResult(overrides: Partial<CheckResult> = {}): CheckResult {
  return {
    user: ravi,
    permission: "event.create",
    ig: webGroup,
    allowed: true,
    scope: { igs: [webGroup] },
    because: [
      {
        role: {
          id: "r-web-lead",
          title: "WEB IGLead",
          key: null,
          kind: "system",
        },
        link_id: "l-9",
      },
    ],
    ...overrides,
  };
}

export function auditEntry(overrides: Partial<AuditEntry> = {}): AuditEntry {
  return {
    id: "a-1",
    created_at: "2026-12-27T09:00:00Z",
    actor: asha,
    action: "link.create",
    role: {
      id: "r-reviewer",
      title: "Content Reviewer",
      key: "content_reviewer",
      kind: "access",
    },
    user: ravi,
    before: null,
    after: { link_id: "l-1" },
    reason: null,
    undoes: null,
    undone_by: null,
    undoable: true,
    ...overrides,
  };
}

export const pagination = {
  count: 1,
  totalPages: 1,
  isNext: false,
  isPrev: false,
  nextPage: null,
};

/** The envelope the API wraps every response in. */
export function ok<T>(response: T, message = "") {
  return {
    hasError: false,
    statusCode: 200,
    message: message ? { general: [message] } : {},
    response,
  };
}
