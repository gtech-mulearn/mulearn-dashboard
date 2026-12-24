import { z } from "zod";
import { apiClient } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import { ApiResponseSchema } from "../schemas/task-type.schema";
import {
  DropdownResponseSchema,
  type ReferenceItem,
  SingleTaskResponseSchema,
  type Task,
  type TaskCreateRequest,
  TaskMutationResponseSchema,
  type TaskReferenceData,
  TasksResponseSchema,
} from "../schemas/tasks.schema";
import type {
  PublicTaskListParams,
  TaskListData,
  TaskListParams,
} from "../types/tasks.types";

function buildTaskListQuery(params: TaskListParams): URLSearchParams {
  const query = new URLSearchParams({
    pageIndex: String(params.pageIndex),
    perPage: String(params.perPage),
  });

  if (params.search?.trim()) {
    query.set("search", params.search.trim());
  }
  if (params.sortBy?.trim()) {
    query.set("sortBy", params.sortBy.trim());
  }

  return query;
}

async function fetchTaskList(
  url: string,
  params: TaskListParams,
): Promise<TaskListData> {
  const query = buildTaskListQuery(params);

  const response = await apiClient.get(
    `${url}?${query.toString()}`,
    TasksResponseSchema,
    { skipAuthRedirectOn403: true },
  );

  return (
    response.response ??
    response.data ?? {
      data: [],
      pagination: { count: 0, totalPages: 1, isNext: false, isPrev: false },
    }
  );
}

/** Tasks pre-filtered to active: true, server-side (GET /task/active/) */
export async function fetchActiveTasks(
  params: TaskListParams,
): Promise<TaskListData> {
  return fetchTaskList(endpoints.admin.tasks.active, params);
}

/** Tasks pre-filtered to active: false, server-side (GET /task/inactive/) */
export async function fetchInactiveTasks(
  params: TaskListParams,
): Promise<TaskListData> {
  return fetchTaskList(endpoints.admin.tasks.inactive, params);
}

export async function fetchPublicTasks(
  params: PublicTaskListParams,
): Promise<TaskListData> {
  const query = new URLSearchParams({
    pageIndex: String(params.pageIndex),
    perPage: String(params.perPage),
  });

  if (params.search?.trim()) {
    query.set("search", params.search.trim());
  }
  if (params.sortBy?.trim()) {
    query.set("sortBy", params.sortBy.trim());
  }
  if (params.ig_id?.trim()) {
    query.set("ig_id", params.ig_id.trim());
  }
  if (params.event_id?.trim()) {
    query.set("event_id", params.event_id.trim());
  }
  if (params.is_event_task) {
    query.set("is_event_task", "true");
  }
  if (params.event_tasks_only) {
    query.set("event_tasks_only", "true");
  }
  if (params.task_source) {
    query.set("task_source", params.task_source);
  }

  const response = await apiClient.get(
    `${endpoints.admin.tasks.publicList}?${query.toString()}`,
    TasksResponseSchema,
    { skipAuthRedirectOn403: true },
  );

  return (
    response.response ??
    response.data ?? {
      data: [],
      pagination: { count: 0, totalPages: 1, isNext: false, isPrev: false },
    }
  );
}

export async function fetchTaskDetail(id: string): Promise<Task> {
  const response = await apiClient.get(
    endpoints.admin.tasks.detail(id),
    SingleTaskResponseSchema,
    { skipAuthRedirectOn403: true },
  );

  const task = response.response ?? response.data;
  if (!task) {
    throw new Error("Task not found");
  }
  return task;
}

export async function createTask(
  data: TaskCreateRequest,
): Promise<Task | undefined> {
  const response = await apiClient.post(
    endpoints.admin.tasks.base,
    data,
    TaskMutationResponseSchema,
    { skipAuthRedirectOn403: true },
  );
  const result = response.response ?? response.data;
  return result as Task | undefined;
}

export async function updateTask(
  id: string,
  data: Partial<TaskCreateRequest>,
): Promise<Task | undefined> {
  const response = await apiClient.put(
    endpoints.admin.tasks.detail(id),
    data,
    TaskMutationResponseSchema,
    { skipAuthRedirectOn403: true },
  );
  const result = response.response ?? response.data;
  return result as Task | undefined;
}

export async function deleteTask(id: string): Promise<void> {
  await apiClient.delete(endpoints.admin.tasks.detail(id), {
    skipAuthRedirectOn403: true,
  });
}

export async function importTasks(file: File): Promise<unknown> {
  const formData = new FormData();
  formData.append("file", file);

  const schema = ApiResponseSchema(z.unknown());
  const response = await apiClient.post(
    endpoints.admin.tasks.import,
    formData,
    schema,
    {
      isFormData: true,
      skipAuthRedirectOn403: true,
    },
  );

  return response.response ?? response.data;
}

type DropdownItem = string | { id: string; name?: string; title?: string };

/** Fetch a task reference dropdown (returns [] on error so forms degrade gracefully). */
export async function fetchTaskDropdown(url: string): Promise<ReferenceItem[]> {
  try {
    const res = await apiClient.get(url, DropdownResponseSchema, {
      skipAuthRedirectOn403: true,
    });
    const data: DropdownItem[] = res.response ?? res.data ?? [];
    return data.map((item) =>
      typeof item === "string"
        ? { id: item, name: item, title: item }
        : {
            id: item.id,
            name: item.name,
            title: item.title,
          },
    );
  } catch (err) {
    console.error(`Failed to fetch references from ${url}:`, err);
    return [];
  }
}

export async function fetchTaskReferences(): Promise<TaskReferenceData> {
  const [levels, igs, organizations, channels, types, events, skills] =
    await Promise.all([
      fetchTaskDropdown(endpoints.admin.tasks.levels),
      fetchTaskDropdown(endpoints.admin.tasks.igs),
      fetchTaskDropdown(endpoints.admin.tasks.organizations),
      fetchTaskDropdown(endpoints.admin.tasks.channels),
      fetchTaskDropdown(endpoints.admin.tasks.types),
      fetchTaskDropdown(endpoints.admin.tasks.events),
      fetchTaskDropdown(endpoints.admin.tasks.skills),
    ]);

  return {
    levels,
    igs,
    organizations,
    channels,
    types,
    events,
    skills,
  };
}
