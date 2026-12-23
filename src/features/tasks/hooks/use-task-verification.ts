"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiResponseError } from "@/hooks/use-get-error";
import { extractApiErrorCode } from "../api/ig-tasks.api";
import {
  fetchPendingTasks,
  type PendingTasksListParams,
  reviewTask,
} from "../api/task-verification.api";
import type { ReviewActionValues } from "../schemas/task-verification.schema";
import { igTasksKeys, tasksKeys, taskVerificationKeys } from "./query-keys";
import { useTaskQueryErrorToast } from "./task-error";

const ERROR_CODE_FALLBACKS: Record<string, string> = {
  INVALID_ACTION:
    "Invalid review action. Must be approve, reject, or request changes.",
  REASON_REQUIRED: "A reason is required to reject or request changes.",
  INVALID_STATUS_TRANSITION:
    "Only pending tasks can be reviewed. Refresh to see the latest status.",
  TASK_NOT_FOUND: "Task not found or has been deleted.",
};

export function usePendingTasks(params: PendingTasksListParams = {}) {
  const query = useQuery({
    queryKey: taskVerificationKeys.list(params as Record<string, unknown>),
    queryFn: () => fetchPendingTasks(params),
    placeholderData: (prev) => prev,
    retry: (failureCount, error) => {
      if (
        error instanceof Error &&
        "status" in error &&
        (error as { status: number }).status === 403
      )
        return false;
      return failureCount < 2;
    },
    staleTime: 2 * 60 * 1000,
  });

  useTaskQueryErrorToast(query.error, "Failed to load pending tasks.");
  return query;
}

export function useReviewTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      taskId,
      data,
    }: {
      taskId: string;
      data: ReviewActionValues;
    }) => reviewTask(taskId, data),
    onSuccess: (_result, { taskId, data }) => {
      void queryClient.invalidateQueries({
        queryKey: taskVerificationKeys.all,
      });
      void queryClient.invalidateQueries({
        queryKey: igTasksKeys.all,
      });
      void queryClient.invalidateQueries({
        queryKey: igTasksKeys.detail(taskId),
      });
      void queryClient.invalidateQueries({
        queryKey: igTasksKeys.historyAll(),
      });
      if (data.action === "approve") {
        void queryClient.invalidateQueries({ queryKey: tasksKeys.all });
        void queryClient.invalidateQueries({ queryKey: ["public-tasks"] });
        void queryClient.invalidateQueries({ queryKey: ["mujourney"] });
      }
      toast.success(
        data.action === "approve"
          ? "Task approved and is now live."
          : data.action === "request_changes"
            ? "Changes requested. The task moves to Changes requested."
            : "Task application rejected.",
      );
    },
    onError: (error) => {
      const code = extractApiErrorCode(error);
      const fallback =
        (code && ERROR_CODE_FALLBACKS[code]) ||
        "Failed to submit review status.";
      toast.error(getApiResponseError(error, { fallback }));
    },
  });
}
