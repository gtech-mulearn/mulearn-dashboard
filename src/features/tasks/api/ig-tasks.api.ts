import { apiClient } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import { ApiError } from "@/api/errors";
import type {
  IgTaskCreateResult,
  IgTaskDeleteResult,
  IgTaskItem,
  IgTaskListParams,
  IgTaskReferenceData,
  IgTaskWritePayload,
  LeadIgItem,
  LeadIgListParams,
  TaskHistoryItem,
  TaskHistoryParams,
} from "../schemas/ig-tasks.schema";
import {
  IgTaskCreateResponseSchema,
  IgTaskDeleteResponseSchema,
  IgTaskDetailResponseSchema,
  IgTaskListResponseSchema,
  LeadIgListResponseSchema,
  TaskHistoryListResponseSchema,
} from "../schemas/ig-tasks.schema";
import {
  DropdownResponseSchema,
  type ReferenceItem,
} from "../schemas/tasks.schema";

const OPT = { skipAuthRedirectOn403: true } as const;

export interface PaginatedResult<T> {
  data: T[];
  totalPages: number;
  totalItems: number;
  isNext: boolean;
  isPrev: boolean;
}

// ============================================
// Endpoint 1: List IG Lead Assigned Interest Groups
// GET /api/v1/dashboard/ig/?scope=lead
// ============================================

export async function fetchLeadInterestGroups(
  params: LeadIgListParams = {},
): Promise<PaginatedResult<LeadIgItem>> {
  const q = new URLSearchParams({ scope: "lead" });
  if (params.search?.trim()) q.set("search", params.search.trim());
  if (params.sortBy?.trim()) q.set("sortBy", params.sortBy.trim());
  if (params.pageIndex) q.set("pageIndex", String(params.pageIndex));
  if (params.perPage) q.set("perPage", String(params.perPage));

  const res = await apiClient.get(
    `${endpoints.admin.interestGroups.list}?${q.toString()}`,
    LeadIgListResponseSchema,
    OPT,
  );

  const items = res.response?.data ?? [];
  const pagination = res.response?.pagination;
  return {
    data: items,
    totalPages: pagination?.totalPages ?? 1,
    totalItems: pagination?.count ?? items.length,
    isNext: pagination?.isNext ?? false,
    isPrev: pagination?.isPrev ?? false,
  };
}

/**
 * Fetch only the reference dropdowns accessible to IG Leads:
 * assigned IGs, channels, levels, task types, and skills.
 * Does NOT call admin-only endpoints (organizations, events, task/ig/).
 */
export async function fetchIgTaskReferences(): Promise<IgTaskReferenceData> {
  type DropdownItem = string | { id: string; name?: string; title?: string };

  const safeFetch = async (url: string): Promise<ReferenceItem[]> => {
    try {
      const res = await apiClient.get(url, DropdownResponseSchema, OPT);
      const data: DropdownItem[] = res.response ?? [];
      return data.map((item) =>
        typeof item === "string"
          ? { id: item, name: item, title: item }
          : { id: item.id, name: item.name, title: item.title },
      );
    } catch {
      return [];
    }
  };

  const [igsRes, channels, levels, types, skills] = await Promise.all([
    fetchLeadInterestGroups({ perPage: 100, sortBy: "name" }).catch(() => ({
      data: [] as LeadIgItem[],
      totalPages: 1,
      totalItems: 0,
      isNext: false,
      isPrev: false,
    })),
    safeFetch(endpoints.admin.tasks.channels),
    safeFetch(endpoints.admin.tasks.levels),
    safeFetch(endpoints.admin.tasks.types),
    safeFetch(endpoints.admin.tasks.skills),
  ]);

  return {
    igs: igsRes.data,
    channels,
    levels,
    types,
    skills,
  };
}

// ============================================
// Endpoint 2: List IG Lead Tasks
// GET /api/v1/dashboard/ig/tasks/
// ============================================

export async function fetchIgTasks(
  params: IgTaskListParams = {},
): Promise<PaginatedResult<IgTaskItem>> {
  const q = new URLSearchParams();
  if (params.approval_status) q.set("approval_status", params.approval_status);
  if (params.ig_id) q.set("ig_id", params.ig_id);
  if (params.cluster) q.set("cluster", params.cluster);
  if (params.level_id) q.set("level_id", params.level_id);
  if (params.type_id) q.set("type_id", params.type_id);
  if (params.channel_id) q.set("channel_id", params.channel_id);
  if (typeof params.active === "boolean")
    q.set("active", String(params.active));
  if (params.created_by) q.set("created_by", params.created_by);
  if (params.pageIndex) q.set("pageIndex", String(params.pageIndex));
  if (params.perPage) q.set("perPage", String(params.perPage));
  if (params.search?.trim()) q.set("search", params.search.trim());
  if (params.sortBy?.trim()) q.set("sortBy", params.sortBy.trim());

  const query = q.toString();
  const url = query
    ? `${endpoints.igTasks.list}?${query}`
    : endpoints.igTasks.list;

  const res = await apiClient.get(url, IgTaskListResponseSchema, OPT);
  const items = res.response?.data ?? [];
  const pagination = res.response?.pagination;

  return {
    data: items,
    totalPages: pagination?.totalPages ?? 1,
    totalItems: pagination?.count ?? items.length,
    isNext: pagination?.isNext ?? false,
    isPrev: pagination?.isPrev ?? false,
  };
}

// ============================================
// Endpoint 3: Create IG Task
// POST /api/v1/dashboard/ig/tasks/
// ============================================

export async function createIgTask(
  data: IgTaskWritePayload,
): Promise<IgTaskCreateResult> {
  const res = await apiClient.post(
    endpoints.igTasks.create,
    data,
    IgTaskCreateResponseSchema,
    OPT,
  );
  return res.response;
}

// ============================================
// Endpoint 4: Get IG Task Detail
// GET /api/v1/dashboard/ig/tasks/{task_id}/
// ============================================

export async function fetchIgTaskDetail(taskId: string): Promise<IgTaskItem> {
  const res = await apiClient.get(
    endpoints.igTasks.detail(taskId),
    IgTaskDetailResponseSchema,
    OPT,
  );
  return res.response;
}

// ============================================
// Endpoint 5: Update & Resubmit IG Task
// PATCH /api/v1/dashboard/ig/tasks/{task_id}/
// ============================================

export async function updateIgTask(
  taskId: string,
  data: Partial<IgTaskWritePayload>,
): Promise<IgTaskItem> {
  const res = await apiClient.patch(
    endpoints.igTasks.update(taskId),
    data,
    IgTaskDetailResponseSchema,
    OPT,
  );
  return res.response;
}

// ============================================
// Endpoint 6: Soft-Delete IG Task
// DELETE /api/v1/dashboard/ig/tasks/{task_id}/
// ============================================

export async function deleteIgTask(
  taskId: string,
): Promise<IgTaskDeleteResult> {
  const res = await apiClient.delete(
    endpoints.igTasks.delete(taskId),
    undefined,
    IgTaskDeleteResponseSchema,
    OPT,
  );
  return res.response;
}

// ============================================
// Endpoint 9: Task Audit History
// GET /api/v1/dashboard/ig/tasks/{task_id}/history/
// ============================================

export async function fetchTaskHistory(
  taskId: string,
  params: TaskHistoryParams = {},
): Promise<PaginatedResult<TaskHistoryItem>> {
  const q = new URLSearchParams();
  if (params.action_type) q.set("action_type", params.action_type);
  if (params.actor_id) q.set("actor_id", params.actor_id);
  if (params.date_from) q.set("date_from", params.date_from);
  if (params.date_to) q.set("date_to", params.date_to);
  if (params.pageIndex) q.set("pageIndex", String(params.pageIndex));
  if (params.perPage) q.set("perPage", String(params.perPage));
  if (params.sortBy?.trim()) q.set("sortBy", params.sortBy.trim());

  const query = q.toString();
  const url = query
    ? `${endpoints.igTasks.history(taskId)}?${query}`
    : endpoints.igTasks.history(taskId);

  const res = await apiClient.get(url, TaskHistoryListResponseSchema, OPT);
  const items = res.response?.data ?? [];
  const pagination = res.response?.pagination;

  return {
    data: items,
    totalPages: pagination?.totalPages ?? 1,
    totalItems: pagination?.count ?? items.length,
    isNext: pagination?.isNext ?? false,
    isPrev: pagination?.isPrev ?? false,
  };
}

/**
 * Extract field-level validation errors from Django's `{ message: { field: ["..."] } }`
 * response so forms can attach them directly to inputs with `setError`.
 */
export function extractApiFieldErrors(error: unknown): Record<string, string> {
  if (
    !(error instanceof ApiError) ||
    !error.data ||
    typeof error.data !== "object"
  ) {
    return {};
  }
  const msg = (error.data as Record<string, unknown>).message;
  if (!msg || typeof msg !== "object") return {};

  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(msg as Record<string, unknown>)) {
    if (key === "general" || key === "error_code") continue;
    if (Array.isArray(value) && typeof value[0] === "string") {
      result[key] = value[0];
    } else if (typeof value === "string" && value.trim()) {
      result[key] = value;
    }
  }
  return result;
}

/** Extract the backend's structured `error_code` if present. */
export function extractApiErrorCode(error: unknown): string | null {
  if (
    !(error instanceof ApiError) ||
    !error.data ||
    typeof error.data !== "object"
  ) {
    return null;
  }
  const msg = (error.data as Record<string, unknown>).message;
  if (msg && typeof msg === "object") {
    const code = (msg as Record<string, unknown>).error_code;
    if (typeof code === "string" && code.trim()) return code;
  }
  return null;
}
