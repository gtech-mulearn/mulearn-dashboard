/**
 * Filtering the roles list
 *
 * 📍 src/features/access-control/lib/role-filter.ts
 */

import type { Role } from "../schemas/access.schema";
import { matches } from "./labels";

export const ROLE_FILTERS = ["all", "system", "access", "label"] as const;
export type RoleFilter = (typeof ROLE_FILTERS)[number];

const FILTER_LABELS: Record<RoleFilter, string> = {
  all: "All",
  system: "System",
  access: "Access",
  label: "Labels",
};

/** Roles of one kind ("all" keeps every kind) whose title or key matches. */
export function filterRoles(
  roles: readonly Role[],
  filter: RoleFilter,
  query: string,
): Role[] {
  return roles.filter(
    (role) =>
      (filter === "all" || role.kind === filter) &&
      matches(query, role.title, role.key),
  );
}

/** The chips with their counts: "All · 23", "System · 16". */
export function roleFilterOptions(roles: readonly Role[]) {
  return ROLE_FILTERS.map((filter) => ({
    value: filter,
    label: `${FILTER_LABELS[filter]} · ${
      filter === "all"
        ? roles.length
        : roles.filter((role) => role.kind === filter).length
    }`,
  }));
}
