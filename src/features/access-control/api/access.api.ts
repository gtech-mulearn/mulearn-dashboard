/**
 * Access control API
 *
 * 📍 src/features/access-control/api/access.api.ts
 *
 * One function per route of the role editor API. Reads parse strictly: a
 * response that no longer matches the contract fails loudly (an error state)
 * instead of rendering half a permission table. Writes return what the
 * contract says they return.
 */

import type { z } from "zod";
import { apiClient } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import { ApiResponseSchema } from "@/lib/schemas/api-response";
import {
  type AuditEntry,
  type AuditPage,
  AuditPageSchema,
  type Catalogue,
  CatalogueSchema,
  type CheckResult,
  CheckResultSchema,
  type DirectGrant,
  EmptySchema,
  GrantCreatedSchema,
  type GrantInput,
  type GrantsPreview,
  GrantsPreviewSchema,
  GrantsSavedSchema,
  type Holder,
  type HolderPage,
  HolderPageSchema,
  LinkCreatedSchema,
  type MyAccess,
  MyAccessSchema,
  type PermissionDetail,
  PermissionDetailSchema,
  type PersonAccess,
  PersonAccessSchema,
  type Role,
  type RoleDetail,
  RoleDetailSchema,
  RoleListSchema,
  RoleSavedSchema,
  UndoneSchema,
} from "../schemas/access.schema";

// ─── Helpers ────────────────────────────────────────────────────────────────

const STRICT = { strictSchema: true, skipAuthRedirectOn403: true } as const;

async function read<T>(url: string, schema: z.ZodType<T>): Promise<T> {
  // A strict parse throws on a mismatch, so a returned value has `response`.
  const res = (await apiClient.get(url, ApiResponseSchema(schema), STRICT)) as {
    response: T;
  };
  return res.response;
}

/**
 * A URL with its query string. Empty and undefined values are left out, so
 * `?role=` never reaches the server as a filter on the empty string.
 */
export function withQuery(
  url: string,
  params: Record<string, string | number | undefined | null>,
): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    const text = String(value).trim();
    if (text) query.set(key, text);
  }
  const qs = query.toString();
  return qs ? `${url}?${qs}` : url;
}

export interface PageParams {
  pageIndex: number;
  perPage: number;
  search?: string;
}

// ─── Reads (access.view) ────────────────────────────────────────────────────

export function fetchCatalogue(): Promise<Catalogue> {
  return read(endpoints.access.catalogue, CatalogueSchema);
}

export async function fetchRoles(): Promise<Role[]> {
  const data = await read(endpoints.access.roles, RoleListSchema);
  return data.roles;
}

export function fetchRole(roleId: string): Promise<RoleDetail> {
  return read(endpoints.access.role(roleId), RoleDetailSchema);
}

export function fetchRolePeople(
  roleId: string,
  params: PageParams,
): Promise<HolderPage> {
  return read(
    withQuery(endpoints.access.rolePeople(roleId), { ...params }),
    HolderPageSchema,
  );
}

export function fetchPerson(userId: string): Promise<PersonAccess> {
  return read(endpoints.access.person(userId), PersonAccessSchema);
}

export function fetchPermission(name: string): Promise<PermissionDetail> {
  return read(endpoints.access.permission(name), PermissionDetailSchema);
}

export interface CheckParams {
  user: string;
  permission: string;
  ig?: string;
}

export function fetchCheck(params: CheckParams): Promise<CheckResult> {
  return read(
    withQuery(endpoints.access.check, { ...params }),
    CheckResultSchema,
  );
}

export interface AuditParams extends PageParams {
  role?: string;
  user?: string;
  action?: string;
}

export function fetchAudit(params: AuditParams): Promise<AuditPage> {
  return read(
    withQuery(endpoints.access.audit, { ...params }),
    AuditPageSchema,
  );
}

export function fetchMyAccess(): Promise<MyAccess> {
  return read(endpoints.access.me, MyAccessSchema);
}

// ─── Writes (access.edit) ───────────────────────────────────────────────────

export interface CreateRolePayload {
  title: string;
  description?: string;
  scope_kind: string;
}

export async function createRole(payload: CreateRolePayload): Promise<Role> {
  const res = await apiClient.post(
    endpoints.access.roles,
    payload,
    ApiResponseSchema(RoleSavedSchema),
    STRICT,
  );
  return res.response.role;
}

export interface UpdateRolePayload {
  title?: string;
  description?: string;
}

export async function updateRole(
  roleId: string,
  payload: UpdateRolePayload,
): Promise<Role> {
  const res = await apiClient.patch(
    endpoints.access.role(roleId),
    payload,
    ApiResponseSchema(RoleSavedSchema),
    STRICT,
  );
  return res.response.role;
}

export async function deleteRole(roleId: string): Promise<void> {
  await apiClient.delete(
    endpoints.access.role(roleId),
    undefined,
    ApiResponseSchema(EmptySchema),
    STRICT,
  );
}

export async function previewGrants(
  roleId: string,
  grants: GrantInput[],
): Promise<GrantsPreview> {
  const res = await apiClient.post(
    endpoints.access.grantsPreview(roleId),
    { grants },
    ApiResponseSchema(GrantsPreviewSchema),
    STRICT,
  );
  return res.response;
}

export async function saveGrants(
  roleId: string,
  grants: GrantInput[],
  reason?: string,
): Promise<void> {
  const body = reason?.trim() ? { grants, reason: reason.trim() } : { grants };
  await apiClient.put(
    endpoints.access.grants(roleId),
    body,
    ApiResponseSchema(GrantsSavedSchema),
    STRICT,
  );
}

export interface AssignPayload {
  user_id: string;
  ig_id?: string;
  expires_at?: string;
}

export async function assignRole(
  roleId: string,
  payload: AssignPayload,
): Promise<Holder> {
  const res = await apiClient.post(
    endpoints.access.rolePeople(roleId),
    payload,
    ApiResponseSchema(LinkCreatedSchema),
    STRICT,
  );
  return res.response.link;
}

export async function revokeLink(roleId: string, linkId: string) {
  await apiClient.delete(
    endpoints.access.roleLink(roleId, linkId),
    undefined,
    ApiResponseSchema(EmptySchema),
    STRICT,
  );
}

export interface DirectGrantPayload {
  permission: string;
  scope_rule: string;
  ig_id?: string;
  reason: string;
  expires_at?: string;
}

export async function giveDirectGrant(
  userId: string,
  payload: DirectGrantPayload,
): Promise<DirectGrant> {
  const res = await apiClient.post(
    endpoints.access.personGrants(userId),
    payload,
    ApiResponseSchema(GrantCreatedSchema),
    STRICT,
  );
  return res.response.grant;
}

export async function takeDirectGrant(userId: string, grantId: string) {
  await apiClient.delete(
    endpoints.access.personGrant(userId, grantId),
    undefined,
    ApiResponseSchema(EmptySchema),
    STRICT,
  );
}

export async function undoEntry(entryId: string): Promise<AuditEntry> {
  const res = await apiClient.post(
    endpoints.access.undo(entryId),
    {},
    ApiResponseSchema(UndoneSchema),
    STRICT,
  );
  return res.response.entry;
}
