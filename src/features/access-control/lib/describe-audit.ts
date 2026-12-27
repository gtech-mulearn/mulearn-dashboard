/**
 * Audit entries in words
 *
 * 📍 src/features/access-control/lib/describe-audit.ts
 *
 * Turns an audit entry into the sentence the audit log and a role's history
 * show ("Gave Campus Lead to Asha Rao"). An action the page does not know
 * still shows, by its stored name.
 */

import type { AuditEntry } from "../schemas/access.schema";

/** Audit actions the filters offer, with the words for each. */
export const AUDIT_ACTIONS: readonly { value: string; label: string }[] = [
  { value: "role.create", label: "Role created" },
  { value: "role.update", label: "Role changed" },
  { value: "role.delete", label: "Role deleted" },
  { value: "role.grants", label: "Grants changed" },
  { value: "link.create", label: "Role given" },
  { value: "link.revoke", label: "Role taken back" },
  { value: "grant.create", label: "Permission given" },
  { value: "grant.delete", label: "Permission taken back" },
];

/** The permission name a direct-grant entry recorded, if any. */
function permissionOf(entry: AuditEntry): string | null {
  for (const state of [entry.after, entry.before]) {
    if (state && typeof state === "object" && "permission" in state) {
      const permission = (state as { permission: unknown }).permission;
      if (typeof permission === "string") return permission;
    }
  }
  return null;
}

export function describeAudit(entry: AuditEntry): string {
  const role = entry.role?.title ?? "a role";
  const user = entry.user?.full_name ?? "someone";
  const permission = permissionOf(entry) ?? "a permission";

  const sentences: Record<string, string> = {
    "role.create": `Created ${role}`,
    "role.update": `Changed ${role}`,
    "role.delete": `Deleted ${role}`,
    "role.grants": `Changed what ${role} allows`,
    "link.create": `Gave ${role} to ${user}`,
    "link.revoke": `Took ${role} back from ${user}`,
    "grant.create": `Gave ${permission} to ${user}`,
    "grant.delete": `Took ${permission} back from ${user}`,
    seed: "Filled the grant tables from the code",
    sync: "Added grants for new permissions",
    break_glass: `Gave ${role} to ${user} from the server`,
  };
  const sentence = sentences[entry.action] ?? entry.action;
  return entry.undoes ? `Undid: ${sentence}` : sentence;
}

/** Who made the change: a person, or the server for break-glass and seeds. */
export function actorName(entry: AuditEntry): string {
  return entry.actor?.full_name ?? "The server";
}
