"use client";

/**
 * Access control reads
 *
 * 📍 src/features/access-control/hooks/use-access-queries.ts
 */

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchIgOptions } from "@/features/mentor/admin/api/ig-options.api";
import {
  type AuditParams,
  type CheckParams,
  fetchAudit,
  fetchCatalogue,
  fetchCheck,
  fetchMyAccess,
  fetchPermission,
  fetchPerson,
  fetchRole,
  fetchRolePeople,
  fetchRoles,
  type PageParams,
} from "../api/access.api";
import { accessKeys } from "./query-keys";

/** The catalogue changes only with a deploy. */
export function useCatalogue() {
  return useQuery({
    queryKey: accessKeys.catalogue(),
    queryFn: fetchCatalogue,
    staleTime: 30 * 60 * 1000,
  });
}

export function useRoles() {
  return useQuery({ queryKey: accessKeys.roles(), queryFn: fetchRoles });
}

export function useRole(roleId: string) {
  return useQuery({
    queryKey: accessKeys.role(roleId),
    queryFn: () => fetchRole(roleId),
    enabled: !!roleId,
  });
}

export function useRolePeople(roleId: string, params: PageParams) {
  return useQuery({
    queryKey: accessKeys.rolePeople(roleId, params),
    queryFn: () => fetchRolePeople(roleId, params),
    enabled: !!roleId,
    placeholderData: keepPreviousData,
  });
}

export function usePerson(userId: string | null) {
  return useQuery({
    queryKey: accessKeys.person(userId ?? ""),
    queryFn: () => fetchPerson(userId ?? ""),
    enabled: !!userId,
  });
}

export function usePermission(name: string | null) {
  return useQuery({
    queryKey: accessKeys.permission(name ?? ""),
    queryFn: () => fetchPermission(name ?? ""),
    enabled: !!name,
  });
}

/** Runs only once a person and a permission are picked. */
export function useCheck(params: CheckParams | null) {
  return useQuery({
    queryKey: accessKeys.check(params ?? { user: "", permission: "" }),
    queryFn: () => fetchCheck(params as CheckParams),
    enabled: !!params?.user && !!params?.permission,
  });
}

export function useAudit(params: AuditParams) {
  return useQuery({
    queryKey: accessKeys.audit(params),
    queryFn: () => fetchAudit(params),
    placeholderData: keepPreviousData,
  });
}

/** The caller's own permissions: decides whether the editor is read-only. */
export function useMyAccess() {
  return useQuery({
    queryKey: accessKeys.me(),
    queryFn: fetchMyAccess,
    staleTime: 60 * 1000,
  });
}

/**
 * Whether the caller may edit. Unknown (loading or failed) counts as no:
 * the server refuses anyway, and a page that offers buttons it will refuse
 * misleads.
 */
export function useCanEdit(): boolean {
  return useHoldsEverywhere("access.edit");
}

/** Whether the caller holds `name` everywhere; unknown counts as no. */
export function useHoldsEverywhere(name: string): boolean {
  const { data } = useMyAccess();
  return (
    data?.permissions.some(
      (p) => p.name === name && p.scope === "everywhere",
    ) ?? false
  );
}

/** Interest groups for the pickers (id → name). */
export function useIgOptions(enabled = true) {
  return useQuery({
    queryKey: [...accessKeys.all, "ig-options"],
    queryFn: fetchIgOptions,
    enabled,
    staleTime: 10 * 60 * 1000,
  });
}
