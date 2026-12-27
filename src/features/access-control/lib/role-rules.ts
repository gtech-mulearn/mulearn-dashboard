/**
 * What the editor may do with a role, as the server decides it
 *
 * 📍 src/features/access-control/lib/role-rules.ts
 */

import type { Role } from "../schemas/access.schema";

/**
 * Whether a holder of access.edit may give or take back this role: not the
 * Admins role, not a label, and a system role only with role.manage too
 * (its title carries powers its grants do not show).
 */
export function canHandOut(
  role: Pick<Role, "read_only" | "kind">,
  canManageRoles: boolean,
): boolean {
  if (role.read_only || role.kind === "label") return false;
  return role.kind !== "system" || canManageRoles;
}

/**
 * Why this role takes no grants, or null when it takes them: a label grants
 * nothing, and a marker role (Student, an interest group's member role, an
 * account state) only marks accounts.
 */
export function noGrantsReason(
  role: Pick<Role, "title" | "kind" | "marks">,
): string | null {
  if (role.kind === "label")
    return `${role.title} is a label: boards, ranks and member lists read it, and it grants no permission. Labels take no grants.`;
  if (role.marks)
    return `${role.title} only marks accounts: everyone it marks would get its grants, so it takes none.`;
  return null;
}
