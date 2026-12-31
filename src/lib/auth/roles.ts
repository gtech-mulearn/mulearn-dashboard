/**
 * Role Constants
 *
 * 📍 src/lib/auth/roles.ts
 *
 * Single source of truth for all role values.
 * These MUST match the backend `RoleType` enum values exactly
 * (see: mulearnbackend/utils/types.py → class RoleType).
 *
 * If a role is renamed on the backend, update it HERE and
 * everything downstream (permissions, route-access, components) updates automatically.
 */

// ─── Role Values ────────────────────────────────────────────
// Each value is the exact string stored in the JWT payload's `roles` array.

export const ROLES = {
  ADMIN: "Admins",
  DISCORD_MODERATOR: "Discord Moderator",
  EX_OFFICIAL: "Ex Official",
  FELLOW: "Fellow",
  ASSOCIATE: "Associate",
  ZONAL_CAMPUS_LEAD: "Zonal Campus Lead",
  APPRAISER: "Appraiser",
  COMPANY: "Company",
  DISTRICT_CAMPUS_LEAD: "District Campus Lead",
  MENTOR: "Mentor",
  INTERN: "Intern",
  INTERN_LEAD: "Intern Lead",
  CAMPUS_LEAD: "Campus Lead",
  BOT_DEV: "Bot Dev",
  PRE_MEMBER: "Pre Member",
  SUSPENDED: "Suspended",
  STUDENT: "Student",
  ENABLER: "Enabler",
  TECH_TEAM: "Tech Team",
  IG_LEAD: "IG Lead",
  IG_CLUSTER_LEAD: "IG Cluster Lead",
  CAMPUS_ACTIVATION_TEAM: "Campus Activation Team",
  LEAD_ENABLER: "Lead Enabler",
} as const;

export type RoleValue = (typeof ROLES)[keyof typeof ROLES];

export type RoleKey = keyof typeof ROLES;

// ─── Dynamic Role Helpers ──────────────────────────────────
// Some roles are generated dynamically per-IG on the backend.
// e.g., "WEBDEV CampusIGLead", "AI IGLead"

/** Per-IG campus lead role suffix since release 1.91 (`{code} CampusIGLead`). */
export const IG_CAMPUS_LEAD_SUFFIX = " CampusIGLead";

/**
 * Pre-1.91 title (`{code} CampusLead`). The 1.91 DB script renames every such
 * role, but JWTs issued before the release still carry the old title until
 * they expire; the backend maps it the same way (utils/permission.py).
 * The core "Campus Lead" role has a space, so it never ends with this.
 */
export const LEGACY_IG_CAMPUS_LEAD_SUFFIX = " CampusLead";

/**
 * Build a dynamic IG Campus Lead role string.
 * Matches: `RoleType.IG_CAMPUS_LEAD_ROLE(ig_code)` on backend.
 */
export function igCampusLeadRole(igCode: string): string {
  return `${igCode}${IG_CAMPUS_LEAD_SUFFIX}`;
}

/**
 * True for a per-IG campus lead role. Deliberately excludes the co-lead
 * (`{code} CampusIGCoLead`): the backend does not treat co-leads as event
 * managers (api/dashboard/events/manage_views.py).
 */
export function isIgCampusLeadRole(role: string): boolean {
  return (
    role.endsWith(IG_CAMPUS_LEAD_SUFFIX) ||
    role.endsWith(LEGACY_IG_CAMPUS_LEAD_SUFFIX)
  );
}

/** True if any role in the array is a per-IG campus lead role. */
export function hasIgCampusLeadRole(roles: readonly string[]): boolean {
  return roles.some(isIgCampusLeadRole);
}

/**
 * Build a dynamic IG Lead role string.
 * Matches: `RoleType.IG_LEAD_ROLE(ig_code)` on backend.
 */
export function igLeadRole(igCode: string): string {
  return `${igCode} IGLead`;
}

/**
 * Returns true if any role in the array is a dynamic IG lead role.
 * e.g. "WEBDEV IGLead", "AI IGLead" — NOT the static "IG Lead" constant.
 */
export function hasIgLeadRole(roles: readonly string[]): boolean {
  return roles.some((r) => r.endsWith(" IGLead"));
}

/** Per-cluster IG lead role suffix (`{cluster} ClusterIGLead`). */
export const IG_CLUSTER_LEAD_SUFFIX = " ClusterIGLead";

/**
 * Build a dynamic IG Cluster Lead role string.
 * e.g. `igClusterLeadRole("coder")` → `"coder ClusterIGLead"`.
 */
export function igClusterLeadRole(cluster: string): string {
  return `${cluster}${IG_CLUSTER_LEAD_SUFFIX}`;
}

/**
 * Returns true if the user holds an IG Cluster Lead role.
 * Matches dynamic per-cluster `"{cluster} ClusterIGLead"` (e.g.
 * `"coder ClusterIGLead"`) as well as the static `"IG Cluster Lead"` role.
 */
export function isIgClusterLeadRole(role: string): boolean {
  return (
    role.endsWith(IG_CLUSTER_LEAD_SUFFIX) || role === ROLES.IG_CLUSTER_LEAD
  );
}

/** True if any role in the array is an IG Cluster Lead role. */
export function hasIgClusterLeadRole(roles: readonly string[]): boolean {
  return roles.some(isIgClusterLeadRole);
}

/** True if the user can review pending tasks (Admin or IG Cluster Lead). */
export function canVerifyTasks(roles: readonly string[]): boolean {
  return roles.includes(ROLES.ADMIN) || hasIgClusterLeadRole(roles);
}

// ─── Role Group Presets ────────────────────────────────────
// Commonly used role combinations. Use these instead of
// repeating arrays of roles across the codebase.

export const ADMIN_ROLES = [ROLES.ADMIN] as const;

export const ASSOCIATE_MANAGEMENT_ROLES = [
  ROLES.ADMIN,
  ROLES.ASSOCIATE,
] as const;

export const FELLOW_MANAGEMENT_ROLES = [ROLES.ADMIN, ROLES.FELLOW] as const;

export const MANAGEMENT_ROLES = [
  ROLES.ADMIN,
  ROLES.ASSOCIATE,
  ROLES.FELLOW,
] as const;

// Backend manage-interns endpoints accept only Admins and Intern Leads.
export const INTERN_MANAGEMENT_ROLES = [
  ROLES.ADMIN,
  ROLES.INTERN_LEAD,
] as const;

/** Appraisers decide task karma; Admins read the queue and revert. */
export const INTERN_APPRAISAL_ROLES = [ROLES.ADMIN, ROLES.APPRAISER] as const;

export const USER_MANAGEMENT_HUB_ROLES = [
  ROLES.ADMIN,
  ROLES.ASSOCIATE,
  ROLES.INTERN_LEAD,
  ROLES.FELLOW,
  ROLES.APPRAISER,
] as const;

export const COMMUNITY_SETTINGS_HUB_ROLES = [
  ROLES.ADMIN,
  ROLES.ASSOCIATE,
  ROLES.FELLOW,
  ROLES.DISCORD_MODERATOR,
] as const;

export const SYSTEM_CONFIG_HUB_ROLES = [
  ROLES.ADMIN,
  ROLES.ASSOCIATE,
  ROLES.FELLOW,
  ROLES.TECH_TEAM,
] as const;

export const DISCORD_MODERATION_ROLES = [
  ROLES.ADMIN,
  ROLES.DISCORD_MODERATOR,
] as const;

export const MANAGEMENT_HUB_ROLES = [
  ROLES.ADMIN,
  ROLES.ASSOCIATE,
  ROLES.FELLOW,
  ROLES.INTERN_LEAD,
  ROLES.TECH_TEAM,
  ROLES.DISCORD_MODERATOR,
  ROLES.APPRAISER,
] as const;

/** Roles that can manage campus-level operations */
export const CAMPUS_MANAGEMENT_ROLES = [
  ROLES.CAMPUS_LEAD,
  ROLES.LEAD_ENABLER,
  ROLES.ENABLER,
] as const;

/** Only the Campus Lead submits work for the Campus Score. */
export const CAMPUS_SCORE_LEAD_ROLES = [ROLES.CAMPUS_LEAD] as const;

/** Campus Score reviewers. Revoking and the activity log stay Admin only. */
export const CAMPUS_SCORE_REVIEW_ROLES = [
  ROLES.ADMIN,
  ROLES.CAMPUS_ACTIVATION_TEAM,
] as const;

/** Roles that can view zonal dashboards */
export const ZONAL_ROLES = [ROLES.ADMIN, ROLES.ZONAL_CAMPUS_LEAD] as const;

/** Roles that can view district dashboards */
export const DISTRICT_ROLES = [
  ROLES.ADMIN,
  ROLES.DISTRICT_CAMPUS_LEAD,
] as const;

/**
 * Roles that can view IG dashboards (static values only).
 * NOTE: Dynamic IG leads ("{igCode} IGLead") are NOT in this array — the
 * static "IG Lead" role is a different string and does not match the
 * `" IGLead"` suffix. Use `hasIgLeadRole(userRoles)` for dynamic checks.
 */
export const IG_ROLES = [ROLES.ADMIN, ROLES.IG_LEAD] as const;

/** Roles with technical access (error logs, debugging tools) */
export const TECH_ROLES = [ROLES.ADMIN, ROLES.TECH_TEAM] as const;

/**
 * Roles allowed to access campus/organization settings.
 * Excludes Company accounts which have no campus affiliation.
 */
export const CAMPUS_SETTINGS_ROLES = [
  ROLES.ADMIN,
  ROLES.DISCORD_MODERATOR,
  ROLES.EX_OFFICIAL,
  ROLES.FELLOW,
  ROLES.ASSOCIATE,
  ROLES.ZONAL_CAMPUS_LEAD,
  ROLES.APPRAISER,
  ROLES.DISTRICT_CAMPUS_LEAD,
  ROLES.MENTOR,
  ROLES.INTERN,
  ROLES.INTERN_LEAD,
  ROLES.CAMPUS_LEAD,
  ROLES.BOT_DEV,
  ROLES.PRE_MEMBER,
  ROLES.SUSPENDED,
  ROLES.STUDENT,
  ROLES.ENABLER,
  ROLES.TECH_TEAM,
  ROLES.IG_LEAD,
  ROLES.CAMPUS_ACTIVATION_TEAM,
  ROLES.LEAD_ENABLER,
] as const;
