/**
 * Permission Definitions
 *
 * 📍 src/lib/auth/permissions.ts
 *
 * Maps granular permission keys to the roles that grant them.
 * Use permissions instead of raw roles in components and hooks
 * for better readability and easier maintenance.
 *
 * Pattern: "domain:action" → [roles that have this permission]
 *
 * When the backend adds a new role or changes access rules,
 * update only this file — all components using `usePermissions()`
 * and `<RoleGate>` will automatically reflect the change.
 */

import {
  hasIgClusterLeadRole,
  hasIgLeadRole,
  isIgCampusLeadRole,
  ROLES,
  type RoleValue,
} from "./roles";

/**
 * Per-IG roles that manage events: "{code} IGLead" and "{code} CampusIGLead"
 * (plus its pre-1.91 "{code} CampusLead" title). Mirrors the backend's
 * dynamic-role check in api/dashboard/events/manage_views.py.
 */
export function hasDynamicEventManagerRole(roles: readonly string[]): boolean {
  return roles.some((r) => r.endsWith(" IGLead") || isIgCampusLeadRole(r));
}

// ─── Permission Map ────────────────────────────────────────

export const PERMISSIONS = {
  // ── User Management ──────────────────────────────────────
  "users:list": [ROLES.ADMIN],
  "users:read": [ROLES.ADMIN],
  "users:write": [ROLES.ADMIN],
  "users:delete": [ROLES.ADMIN],
  "users:verify": [ROLES.ADMIN],
  "users:export_csv": [ROLES.ADMIN],

  // ── Organization Management ──────────────────────────────
  "orgs:list": [ROLES.ADMIN],
  "orgs:manage": [ROLES.ADMIN],
  "orgs:verify": [ROLES.ADMIN],
  "orgs:transfer": [ROLES.ADMIN],

  // ── Campus Management ────────────────────────────────────
  "campus:manage": [ROLES.CAMPUS_LEAD, ROLES.LEAD_ENABLER, ROLES.ENABLER],
  "campus:view_dashboard": [
    ROLES.CAMPUS_LEAD,
    ROLES.LEAD_ENABLER,
    ROLES.ENABLER,
    ROLES.ADMIN,
  ],
  "campus:change_student_type": [
    ROLES.CAMPUS_LEAD,
    ROLES.LEAD_ENABLER,
    ROLES.ENABLER,
  ],
  "campus:transfer_role": [ROLES.CAMPUS_LEAD],

  // ── Zonal & District ─────────────────────────────────────
  // The lead only: the backend lets no Admin in (zonal.dashboard and
  // district.dashboard in mulearn-rs crates/platform/src/permission_rules.rs).
  "zonal:view": [ROLES.ZONAL_CAMPUS_LEAD],
  "district:view": [ROLES.DISTRICT_CAMPUS_LEAD],

  // ── Interest Groups ──────────────────────────────────────
  "ig:manage": [ROLES.ADMIN],
  "ig:lead": [ROLES.ADMIN],
  "ig:export_csv": [ROLES.ADMIN],

  // ── Tasks ─────────────────────────────────────────────────
  "tasks:manage": [ROLES.ADMIN],
  "tasks:create": [ROLES.ADMIN],
  "tasks:bulk_import": [ROLES.ADMIN],
  "task_type:manage": [ROLES.ADMIN],
  "tasks:verify": [ROLES.ADMIN, ROLES.IG_CLUSTER_LEAD],
  "ig_tasks:manage": [],

  // ── Karma ─────────────────────────────────────────────────
  "karma_voucher:manage": [ROLES.ADMIN],
  "karma_voucher:bulk_import": [ROLES.ADMIN],

  // ── Achievements ──────────────────────────────────────────
  "achievements:manage": [ROLES.ADMIN],
  "achievements:issue": [ROLES.ADMIN],
  "achievements:bulk_issue": [ROLES.ADMIN],

  // ── Events & Hackathons ───────────────────────────────────
  "events:manage": [
    ROLES.ADMIN,
    ROLES.CAMPUS_LEAD,
    ROLES.LEAD_ENABLER,
    ROLES.COMPANY,
    ROLES.ENABLER,
    ROLES.MENTOR,
    ROLES.ZONAL_CAMPUS_LEAD,
    ROLES.DISTRICT_CAMPUS_LEAD,
  ],
  "events:manage_co_owners": [
    ROLES.ADMIN,
    ROLES.CAMPUS_LEAD,
    ROLES.LEAD_ENABLER,
    ROLES.COMPANY,
    ROLES.ENABLER,
    ROLES.MENTOR,
    ROLES.ZONAL_CAMPUS_LEAD,
    ROLES.DISTRICT_CAMPUS_LEAD,
  ],
  "events:accept_collaboration": [
    ROLES.ADMIN,
    ROLES.CAMPUS_LEAD,
    ROLES.COMPANY,
  ],
  "events:reject_collaboration": [
    ROLES.ADMIN,
    ROLES.CAMPUS_LEAD,
    ROLES.COMPANY,
  ],

  // ── Roles Management ──────────────────────────────────────
  "roles:manage": [ROLES.ADMIN],

  // ── URL Shortener ─────────────────────────────────────────
  "url_shortener:manage": [ROLES.ADMIN, ROLES.ASSOCIATE],

  // ── Error Log ─────────────────────────────────────────────
  "errors:view": [ROLES.ADMIN, ROLES.TECH_TEAM],

  // ── Dynamic Type ──────────────────────────────────────────
  "dynamic_type:manage": [ROLES.ADMIN],

  // ── Channels ──────────────────────────────────────────────
  "channels:manage": [ROLES.ADMIN],

  // ── Discord Moderation ────────────────────────────────────
  "discord:moderate": [ROLES.ADMIN, ROLES.DISCORD_MODERATOR],

  // ── Locations ─────────────────────────────────────────────
  "locations:manage": [ROLES.ADMIN],

  // ── Skills ────────────────────────────────────────────────
  "skills:manage": [ROLES.ADMIN],

  // ── College Levels ────────────────────────────────────────
  "college_levels:manage": [ROLES.ADMIN],

  // ── Affiliation ───────────────────────────────────────────
  "affiliation:manage": [ROLES.ADMIN],

  // ── Departments ───────────────────────────────────────────
  "departments:manage": [ROLES.ADMIN],

  // ── Launchpad ─────────────────────────────────────────────
  "launchpad:manage": [ROLES.ADMIN],

  // ── LC Meetup Verification ────────────────────────────────
  "lc_meetup:verify": [ROLES.ADMIN],

  // ── Coupon ────────────────────────────────────────────────
  "coupon:manage": [ROLES.ADMIN],

  // ── Task Reports ──────────────────────────────────────────
  "task_reports:view": [ROLES.ADMIN, ROLES.APPRAISER],

  // ── Company ───────────────────────────────────────────────
  "company:profile:view": [ROLES.COMPANY, ROLES.ADMIN],
  "company:profile:edit": [ROLES.COMPANY],
  "company:jobs:view": [ROLES.COMPANY, ROLES.ADMIN],
  "company:jobs:manage": [ROLES.COMPANY],
  "company:verification:manage": [ROLES.ADMIN],

  // ── IG Requests ─────────────────────────────────────────
  "ig_requests:submit": [ROLES.COMPANY],

  // ── Events Wizard ────────────────────────────────────────
  "events:create_as_admin": [ROLES.ADMIN],
  "events:create_as_enabler": [ROLES.ENABLER, ROLES.LEAD_ENABLER],
} as const;

// ─── Types ──────────────────────────────────────────────────

/** Union type of all permission keys */
export type Permission = keyof typeof PERMISSIONS;

/** Get the role array for a permission */
export function getRolesForPermission(
  permission: Permission,
): readonly RoleValue[] {
  return PERMISSIONS[permission];
}

/**
 * Dynamic permission checks for permissions that can't be expressed
 * as static role values (e.g. IG leads with per-IG role strings).
 */
export const DYNAMIC_PERMISSION_CHECKS: Partial<
  Record<Permission, (roles: readonly string[]) => boolean>
> = {
  "ig:lead": (roles) =>
    roles.some((r) => r.endsWith(" IGLead")) || roles.includes(ROLES.ADMIN),

  "ig_tasks:manage": (roles) => hasIgLeadRole(roles),

  "tasks:verify": (roles) =>
    roles.includes(ROLES.ADMIN) || hasIgClusterLeadRole(roles),

  "events:manage": hasDynamicEventManagerRole,

  "events:manage_co_owners": hasDynamicEventManagerRole,

  "events:accept_collaboration": hasDynamicEventManagerRole,

  "events:reject_collaboration": hasDynamicEventManagerRole,
};

/**
 * Check if a user's roles satisfy a specific permission.
 * Checks static roles first, then dynamic predicates.
 * This is a pure function — no React dependency.
 */
export function hasPermission(
  userRoles: readonly string[],
  permission: Permission,
): boolean {
  const requiredRoles = PERMISSIONS[permission];
  if (requiredRoles.some((role) => userRoles.includes(role))) return true;
  return DYNAMIC_PERMISSION_CHECKS[permission]?.(userRoles) ?? false;
}

/**
 * Check if a user's roles include any of the given roles.
 * Use this for direct role checks (not permission-based).
 */
export function hasAnyRole(
  userRoles: readonly string[],
  allowedRoles: readonly string[],
): boolean {
  return allowedRoles.some((role) => userRoles.includes(role));
}
