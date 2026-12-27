/**
 * Access control query keys
 *
 * 📍 src/features/access-control/hooks/query-keys.ts
 *
 * One factory for every cached read, so a write can invalidate exactly the
 * reads it changes.
 */

import type { AuditParams, CheckParams, PageParams } from "../api/access.api";

export const accessKeys = {
  all: ["access-control"] as const,
  catalogue: () => [...accessKeys.all, "catalogue"] as const,
  roles: () => [...accessKeys.all, "roles"] as const,
  role: (roleId: string) => [...accessKeys.roles(), roleId] as const,
  rolePeople: (roleId: string, params?: PageParams) =>
    params
      ? ([...accessKeys.role(roleId), "people", params] as const)
      : ([...accessKeys.role(roleId), "people"] as const),
  people: () => [...accessKeys.all, "people"] as const,
  person: (userId: string) => [...accessKeys.people(), userId] as const,
  permissions: () => [...accessKeys.all, "permissions"] as const,
  permission: (name: string) => [...accessKeys.permissions(), name] as const,
  checks: () => [...accessKeys.all, "check"] as const,
  check: (params: CheckParams) => [...accessKeys.checks(), params] as const,
  audits: () => [...accessKeys.all, "audit"] as const,
  audit: (params: AuditParams) => [...accessKeys.audits(), params] as const,
  me: () => [...accessKeys.all, "me"] as const,
} as const;
