/**
 * Tasks Query Keys
 *
 * 📍 src/features/tasks/hooks/query-keys.ts
 */

import type {
  IgTaskListParams,
  LeadIgListParams,
  TaskHistoryParams,
} from "../schemas/ig-tasks.schema";
import type { TaskListParams } from "../types/tasks.types";

export const tasksKeys = {
  all: ["tasks"] as const,
  active: (params: TaskListParams) =>
    [...tasksKeys.all, "active", params] as const,
  inactive: (params: TaskListParams) =>
    [...tasksKeys.all, "inactive", params] as const,
};

export const taskVerificationKeys = {
  all: ["task-verification-list"] as const,
  list: (params: Record<string, unknown>) =>
    [...taskVerificationKeys.all, "list", params] as const,
};

export const igTasksKeys = {
  all: ["ig-tasks"] as const,
  leadIgs: (params: LeadIgListParams = {}) =>
    [...igTasksKeys.all, "lead-igs", params] as const,
  references: () => [...igTasksKeys.all, "references"] as const,
  list: (params: IgTaskListParams) =>
    [...igTasksKeys.all, "list", params] as const,
  detail: (taskId: string) => [...igTasksKeys.all, "detail", taskId] as const,
  historyAll: () => [...igTasksKeys.all, "history"] as const,
  history: (taskId: string, params: TaskHistoryParams = {}) =>
    [...igTasksKeys.all, "history", taskId, params] as const,
};
