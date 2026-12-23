"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiResponseError } from "@/hooks/use-get-error";
import {
  createIgTask,
  deleteIgTask,
  fetchIgTaskDetail,
  fetchIgTaskReferences,
  fetchIgTasks,
  fetchLeadInterestGroups,
  fetchTaskHistory,
  updateIgTask,
} from "../api/ig-tasks.api";
import type {
  IgTaskListParams,
  IgTaskWritePayload,
  LeadIgListParams,
  TaskHistoryParams,
} from "../schemas/ig-tasks.schema";
import { igTasksKeys, taskVerificationKeys } from "./query-keys";
import { useTaskQueryErrorToast } from "./task-error";

const NO_RETRY_ON_AUTH_ERROR = (failureCount: number, error: unknown) => {
  if (error instanceof Error && "status" in error) {
    const status = (error as { status: number }).status;
    if (status === 403 || status === 404) return false;
  }
  return failureCount < 2;
};

export function useLeadInterestGroups(
  params: LeadIgListParams = {},
  options?: { enabled?: boolean },
) {
  const query = useQuery({
    queryKey: igTasksKeys.leadIgs(params),
    queryFn: () => fetchLeadInterestGroups(params),
    staleTime: 5 * 60 * 1000,
    retry: NO_RETRY_ON_AUTH_ERROR,
    ...options,
  });

  useTaskQueryErrorToast(
    query.error,
    "Failed to load your assigned Interest Groups.",
  );
  return query;
}

export function useIgTaskReferences(options?: { enabled?: boolean }) {
  const query = useQuery({
    queryKey: igTasksKeys.references(),
    queryFn: fetchIgTaskReferences,
    staleTime: 5 * 60 * 1000,
    retry: NO_RETRY_ON_AUTH_ERROR,
    ...options,
  });

  useTaskQueryErrorToast(query.error, "Failed to load task form options.");
  return query;
}

export function useIgTasks(
  params: IgTaskListParams = {},
  options?: { enabled?: boolean },
) {
  const query = useQuery({
    queryKey: igTasksKeys.list(params),
    queryFn: () => fetchIgTasks(params),
    placeholderData: (prev) => prev,
    retry: NO_RETRY_ON_AUTH_ERROR,
    ...options,
  });

  useTaskQueryErrorToast(query.error, "Failed to load IG tasks.");
  return query;
}

export function useIgTaskDetail(
  taskId: string | null | undefined,
  options?: { enabled?: boolean },
) {
  const query = useQuery({
    queryKey: igTasksKeys.detail(taskId ?? ""),
    queryFn: () => fetchIgTaskDetail(taskId ?? ""),
    enabled: Boolean(taskId) && (options?.enabled ?? true),
    retry: NO_RETRY_ON_AUTH_ERROR,
  });

  useTaskQueryErrorToast(query.error, "Failed to load task details.");
  return query;
}

export function useTaskHistory(
  taskId: string | null | undefined,
  params: TaskHistoryParams = {},
  options?: { enabled?: boolean },
) {
  const normalizedTaskId = taskId ?? "";
  const query = useQuery({
    queryKey: igTasksKeys.history(normalizedTaskId, params),
    queryFn: () => fetchTaskHistory(normalizedTaskId, params),
    enabled: Boolean(taskId) && (options?.enabled ?? true),
    // Keep previous page/filter data only for the SAME task so opening a
    // different uncached task never flashes the prior task's audit trail.
    placeholderData: (prev, previousQuery) =>
      previousQuery?.queryKey[2] === normalizedTaskId ? prev : undefined,
    retry: NO_RETRY_ON_AUTH_ERROR,
  });

  useTaskQueryErrorToast(query.error, "Failed to load task history.");
  return query;
}

export function useCreateIgTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: IgTaskWritePayload) => createIgTask(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: igTasksKeys.all });
      void queryClient.invalidateQueries({
        queryKey: taskVerificationKeys.all,
      });
      toast.success("Task submitted for verification.");
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, { fallback: "Failed to submit task." }),
      );
    },
  });
}

export function useUpdateIgTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      taskId,
      data,
    }: {
      taskId: string;
      data: Partial<IgTaskWritePayload>;
    }) => updateIgTask(taskId, data),
    onSuccess: (_result, { taskId }) => {
      void queryClient.invalidateQueries({ queryKey: igTasksKeys.all });
      void queryClient.invalidateQueries({
        queryKey: igTasksKeys.detail(taskId),
      });
      void queryClient.invalidateQueries({
        queryKey: igTasksKeys.history(taskId),
      });
      void queryClient.invalidateQueries({
        queryKey: taskVerificationKeys.all,
      });
      toast.success("Task updated and resubmitted for verification.");
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, { fallback: "Failed to update task." }),
      );
    },
  });
}

export function useDeleteIgTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (taskId: string) => deleteIgTask(taskId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: igTasksKeys.all });
      void queryClient.invalidateQueries({
        queryKey: taskVerificationKeys.all,
      });
      toast.success("Task deleted successfully.");
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, { fallback: "Failed to delete task." }),
      );
    },
  });
}
