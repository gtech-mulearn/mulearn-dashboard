"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { leaderboardKeys } from "@/features/leaderboard";
import {
  type CvpTaskListParams,
  deleteCvpTask,
  getCvpTask,
  getReview,
  type LogListParams,
  listCvpTasks,
  listLogs,
  listReviews,
  type ReviewListParams,
  reviewSubmission,
  saveCvpTask,
} from "../api";
import type { CvpTaskFormValues, ReviewAction } from "../schemas";
import { campusScoreKeys } from "./query-keys";
import { useMutationError } from "./use-submissions";

export function useReviews(params: ReviewListParams) {
  return useQuery({
    queryKey: campusScoreKeys.reviewList(params),
    queryFn: () => listReviews(params),
    placeholderData: keepPreviousData,
  });
}

export function useReview(id: string) {
  return useQuery({
    queryKey: campusScoreKeys.review(id),
    queryFn: () => getReview(id),
  });
}

const DONE: Record<ReviewAction, string> = {
  approve: "Approved and points awarded",
  "request-changes": "Changes requested",
  reject: "Submission rejected",
  revoke: "Approval revoked and points taken back",
};

export function useReviewSubmission(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: { action: ReviewAction; note: string }) =>
      reviewSubmission(id, vars.action, vars.note),
    onSuccess: (_, { action }) => {
      queryClient.invalidateQueries({ queryKey: campusScoreKeys.all });
      // Only these two change a campus's points.
      if (action === "approve" || action === "revoke") {
        queryClient.invalidateQueries({
          queryKey: leaderboardKeys.campusScores(),
        });
      }
      toast.success(DONE[action]);
    },
    onError: useMutationError("Failed to save your review"),
  });
}

export function useCvpTasks(params: CvpTaskListParams) {
  return useQuery({
    queryKey: campusScoreKeys.cvpTaskList(params),
    queryFn: () => listCvpTasks(params),
    placeholderData: keepPreviousData,
  });
}

export function useCvpTask(id: string) {
  return useQuery({
    queryKey: campusScoreKeys.cvpTask(id),
    queryFn: () => getCvpTask(id),
  });
}

export function useSaveCvpTask(id?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: Partial<CvpTaskFormValues>) => saveCvpTask(id, values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: campusScoreKeys.all });
      toast.success(id ? "Task updated" : "Task created");
    },
    onError: useMutationError("Failed to save the task"),
  });
}

export function useDeleteCvpTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteCvpTask,
    onSuccess: () => {
      // Not the detail query: its page is still open and would load a 404.
      for (const queryKey of [
        campusScoreKeys.cvpTaskLists(),
        campusScoreKeys.logs(),
        campusScoreKeys.linkable(),
      ]) {
        queryClient.invalidateQueries({ queryKey });
      }
      toast.success("Task deleted");
    },
    onError: useMutationError("Failed to delete the task"),
  });
}

export function useCampusScoreLogs(params: LogListParams) {
  return useQuery({
    queryKey: campusScoreKeys.logList(params),
    queryFn: () => listLogs(params),
    placeholderData: keepPreviousData,
  });
}
