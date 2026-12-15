import { apiClient, LONG_CALL_TIMEOUT_MS } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import {
  BulkImportResponseSchema,
  type BulkImportResult,
  GenericMutationResponseSchema,
  type Pagination,
  type Role,
  type RoleFormValues,
  type RoleListData,
  RoleListResponseSchema,
  type RoleUser,
  RoleUserFlexibleResponseSchema,
} from "../schemas";

interface FetchRolesParams {
  pageIndex: number;
  perPage: number;
  search?: string;
  sortBy?: string;
}

// ─── Roles CRUD ───────────────────────────────────────────────────────────────

export async function fetchRoles(
  params: FetchRolesParams,
): Promise<RoleListData> {
  const query = new URLSearchParams({
    perPage: String(params.perPage),
    pageIndex: String(params.pageIndex),
  });
  if (params.search?.trim()) query.set("search", params.search.trim());
  if (params.sortBy?.trim()) query.set("sortBy", params.sortBy.trim());

  const response = await apiClient.get(
    `${endpoints.manageRoles.list}?${query.toString()}`,
    RoleListResponseSchema,
  );
  return response.response;
}

export async function createRole(payload: RoleFormValues): Promise<void> {
  await apiClient.post(
    endpoints.manageRoles.create,
    payload,
    GenericMutationResponseSchema,
  );
}

export async function updateRole(
  id: string,
  payload: RoleFormValues,
): Promise<void> {
  await apiClient.patch(
    endpoints.manageRoles.update(id),
    payload,
    GenericMutationResponseSchema,
  );
}

export async function deleteRole(id: string): Promise<void> {
  await apiClient.delete(
    endpoints.manageRoles.delete(id),
    undefined,
    GenericMutationResponseSchema,
  );
}

// ─── CSV download ─────────────────────────────────────────────────────────────

export async function downloadRolesCsvBlob(): Promise<void> {
  const blob = await apiClient.get<Blob>(endpoints.manageRoles.csv, undefined, {
    responseType: "blob",
    timeoutMs: LONG_CALL_TIMEOUT_MS,
  });

  const url = window.URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "roles.csv";

  document.body.appendChild(a);
  a.click();
  a.remove();

  window.URL.revokeObjectURL(url);
}

// ─── User-Role (single assign / remove) ──────────────────────────────────────

/** Safely extract a RoleUser[] from either a plain array or paginated wrapper */
function extractUserArray(data: RoleUser[] | { data: RoleUser[] }): RoleUser[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object" && "data" in data)
    return (data as { data: RoleUser[] }).data;
  return [];
}

export async function fetchUsersByRole(
  roleId: string,
  search?: string,
): Promise<RoleUser[]> {
  const url = search?.trim()
    ? `${endpoints.manageRoles.userRoleSearch(roleId)}?search=${encodeURIComponent(search.trim())}`
    : endpoints.manageRoles.userRoleSearch(roleId);

  const response = await apiClient.get(url, RoleUserFlexibleResponseSchema);
  return extractUserArray(response.response);
}

export interface AssignUserRolePayload {
  user_id: string;
  role_id: string;
  /** Intern / Intern Lead: required. Dates for people who aren't interns yet. */
  team_id?: string;
  join_date?: string;
  end_date?: string;
  mentor_tier?: string;
  ig_ids?: string[];
  org_id?: string;
}

export async function assignUserRole(
  payload: AssignUserRolePayload,
): Promise<void> {
  await apiClient.post(
    endpoints.manageRoles.userRole,
    payload,
    GenericMutationResponseSchema,
  );
}

export async function removeUserRole(payload: {
  user_id: string;
  role_id: string;
}): Promise<void> {
  const queryParams = new URLSearchParams({
    user_id: payload.user_id,
    role_id: payload.role_id,
  });
  await apiClient.delete(
    `${endpoints.manageRoles.userRole}?${queryParams}`,
    payload,
    GenericMutationResponseSchema,
  );
}

// ─── Bulk assign / remove ─────────────────────────────────────────────────────

export interface FetchBulkRoleUsersParams {
  pageIndex: number;
  perPage: number;
  search?: string;
}

export interface BulkRoleUsersPage {
  users: RoleUser[];
  pagination?: Pagination;
}

export async function fetchBulkRoleUsers(
  roleId: string,
  params: FetchBulkRoleUsersParams,
): Promise<BulkRoleUsersPage> {
  const query = new URLSearchParams({
    pageIndex: String(params.pageIndex),
    perPage: String(params.perPage),
  });
  if (params.search?.trim()) query.set("search", params.search.trim());

  const response = await apiClient.get(
    `${endpoints.manageRoles.bulkAssign(roleId)}?${query}`,
    RoleUserFlexibleResponseSchema,
  );
  const data = response.response;
  return {
    users: extractUserArray(data),
    pagination: Array.isArray(data) ? undefined : data.pagination,
  };
}

export async function fetchUsersWithoutRole(
  roleId: string,
): Promise<RoleUser[]> {
  // A PUT that only lists the users without the role.
  const response = await apiClient.put(
    endpoints.manageRoles.bulkAssign(roleId),
    {},
    RoleUserFlexibleResponseSchema,
    { readsOnly: true },
  );
  return extractUserArray(response.response);
}

export interface BulkAssignExtraPayload {
  /** Intern / Intern Lead: required. One tenure for the whole list. */
  team_id?: string;
  join_date?: string;
  end_date?: string;
  mentor_tier?: string;
  ig_ids?: string[];
  org_id?: string;
}

/** Intern / Intern Lead bulk assign: each user handled on their own. */
export interface BulkAssignResult {
  success_count?: number;
  promoted_count?: number;
  failed_count?: number;
  failed?: { user_id: string; muid: string | null; reason: string }[];
}

export async function bulkAssignRole(
  roleId: string,
  users: string[],
  extra?: BulkAssignExtraPayload,
): Promise<BulkAssignResult> {
  const res = await apiClient.post(
    endpoints.manageRoles.bulkAssign(roleId),
    { users, ...extra },
    GenericMutationResponseSchema,
  );
  return (res.response ?? {}) as BulkAssignResult;
}

export async function bulkRemoveRole(
  roleId: string,
  users: string[],
): Promise<void> {
  await apiClient.patch(
    endpoints.manageRoles.bulkAssign(roleId),
    { users },
    GenericMutationResponseSchema,
  );
}

// ─── Excel template + bulk import ────────────────────────────────────────────

export async function downloadBaseTemplate(): Promise<void> {
  const blob = await apiClient.get<Blob>(
    endpoints.manageRoles.baseTemplate,
    undefined,
    { responseType: "blob", timeoutMs: LONG_CALL_TIMEOUT_MS },
  );

  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "role-assignment-template.xlsx";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export async function bulkAssignFromExcel(
  file: File,
): Promise<BulkImportResult> {
  const formData = new FormData();
  formData.append("user_roles_list", file);
  const response = await apiClient.post(
    endpoints.manageRoles.bulkAssignExcel,
    formData,
    BulkImportResponseSchema,
    { isFormData: true },
  );

  return response.response;
}

// Re-export Role type for convenience
export type { Role, RoleUser };
