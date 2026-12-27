"use client";

/**
 * Access control writes
 *
 * 📍 src/features/access-control/hooks/use-access-mutations.ts
 *
 * Every write can change what several screens show (a role's grants change
 * the person pages, the permission pages, the checks and the audit log), so
 * each one invalidates every access read except the catalogue, which only a
 * deploy changes. Only the reads on screen refetch.
 */

import {
  type QueryClient,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiResponseError } from "@/hooks/use-get-error";
import {
  type AssignPayload,
  assignRole,
  type CreateRolePayload,
  createRole,
  type DirectGrantPayload,
  deleteRole,
  giveDirectGrant,
  previewGrants,
  revokeLink,
  saveGrants,
  takeDirectGrant,
  type UpdateRolePayload,
  undoEntry,
  updateRole,
} from "../api/access.api";
import type { GrantInput } from "../schemas/access.schema";
import { accessKeys } from "./query-keys";

/** Marks every access read stale except the catalogue. */
export function invalidateAccess(queryClient: QueryClient) {
  const catalogue = accessKeys.catalogue();
  return queryClient.invalidateQueries({
    queryKey: accessKeys.all,
    predicate: (query) =>
      !(
        query.queryKey.length === catalogue.length &&
        query.queryKey.every((part, i) => part === catalogue[i])
      ),
  });
}

function useAccessWrite<TArgs, TResult>(
  write: (args: TArgs) => Promise<TResult>,
  done: string,
  failed: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSuccess: () => {
      invalidateAccess(queryClient);
      toast.success(done);
    },
    onError: (error) => {
      toast.error(getApiResponseError(error, { fallback: failed }));
    },
  });
}

export function useCreateRole() {
  return useAccessWrite(
    (payload: CreateRolePayload) => createRole(payload),
    "Role created.",
    "Couldn't create the role.",
  );
}

export function useUpdateRole(roleId: string) {
  return useAccessWrite(
    (payload: UpdateRolePayload) => updateRole(roleId, payload),
    "Role updated.",
    "Couldn't update the role.",
  );
}

export function useDeleteRole() {
  return useAccessWrite(
    (roleId: string) => deleteRole(roleId),
    "Role deleted.",
    "Couldn't delete the role.",
  );
}

/** Changes nothing on the server, so it neither invalidates nor toasts success. */
export function usePreviewGrants(roleId: string) {
  return useMutation({
    mutationFn: (grants: GrantInput[]) => previewGrants(roleId, grants),
  });
}

export function useSaveGrants(roleId: string) {
  return useAccessWrite(
    ({ grants, reason }: { grants: GrantInput[]; reason?: string }) =>
      saveGrants(roleId, grants, reason),
    "Grants saved.",
    "Couldn't save the grants.",
  );
}

export function useAssignRole() {
  return useAccessWrite(
    ({ roleId, payload }: { roleId: string; payload: AssignPayload }) =>
      assignRole(roleId, payload),
    "Role given.",
    "Couldn't give the role.",
  );
}

export function useRevokeLink() {
  return useAccessWrite(
    ({ roleId, linkId }: { roleId: string; linkId: string }) =>
      revokeLink(roleId, linkId),
    "Role taken back.",
    "Couldn't take the role back.",
  );
}

export function useGiveDirectGrant(userId: string) {
  return useAccessWrite(
    (payload: DirectGrantPayload) => giveDirectGrant(userId, payload),
    "Permission given.",
    "Couldn't give the permission.",
  );
}

export function useTakeDirectGrant(userId: string) {
  return useAccessWrite(
    (grantId: string) => takeDirectGrant(userId, grantId),
    "Permission taken back.",
    "Couldn't take the permission back.",
  );
}

export function useUndoEntry() {
  return useAccessWrite(
    (entryId: string) => undoEntry(entryId),
    "Undone.",
    "Couldn't undo this change.",
  );
}
