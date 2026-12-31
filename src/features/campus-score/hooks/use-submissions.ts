"use client";

import {
  keepPreviousData,
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { ApiError } from "@/api/errors";
import { getApiResponseError } from "@/hooks/use-get-error";
import {
  createSubmission,
  deleteSubmission,
  getSubmission,
  getTimeline,
  listLinkableEvents,
  listLinkableMeetings,
  listOpenCvpTasks,
  listSubmissions,
  type SubmissionListParams,
  submitSubmission,
  updateSubmission,
} from "../api";
import type { SubmissionPayload } from "../lib/submission-form";
import type { SubmissionType } from "../schemas";
import { campusScoreKeys } from "./query-keys";

// ─── Queries ─────────────────────────────────────────────────────────────────

export function useSubmissions(params: SubmissionListParams) {
  return useQuery({
    queryKey: campusScoreKeys.submissionList(params),
    queryFn: () => listSubmissions(params),
    placeholderData: keepPreviousData,
  });
}

export function useSubmission(id: string) {
  return useQuery({
    queryKey: campusScoreKeys.submission(id),
    queryFn: () => getSubmission(id),
  });
}

export function useSubmissionTimeline(id: string) {
  return useQuery({
    queryKey: campusScoreKeys.timeline(id),
    queryFn: () => getTimeline(id),
  });
}

export function useLinkableMeetings(search: string) {
  return useQuery({
    queryKey: campusScoreKeys.linkableMeetings(search),
    queryFn: () => listLinkableMeetings(search),
    placeholderData: keepPreviousData,
  });
}

export function useLinkableEvents(search: string) {
  return useQuery({
    queryKey: campusScoreKeys.linkableEvents(search),
    queryFn: () => listLinkableEvents(search),
    placeholderData: keepPreviousData,
  });
}

export function useOpenCvpTasks() {
  return useQuery({
    queryKey: campusScoreKeys.openCvpTasks(),
    queryFn: listOpenCvpTasks,
  });
}

// ─── Mutations ───────────────────────────────────────────────────────────────

function refreshLists(queryClient: QueryClient) {
  queryClient.invalidateQueries({
    queryKey: campusScoreKeys.submissionLists(),
  });
  queryClient.invalidateQueries({ queryKey: campusScoreKeys.linkable() });
}

/** Toast the reason; a 409 also means what is on screen is out of date. */
function useSubmissionError(fallback: string) {
  const queryClient = useQueryClient();
  return (error: unknown) => {
    toast.error(getApiResponseError(error, { fallback }));
    if (error instanceof ApiError && error.status === 409) {
      queryClient.invalidateQueries({ queryKey: campusScoreKeys.all });
    }
  };
}

export function useCreateSubmission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: { type: SubmissionType; payload: SubmissionPayload }) =>
      createSubmission(vars.type, vars.payload),
    onSuccess: () => {
      refreshLists(queryClient);
      toast.success("Draft saved");
    },
    onError: useSubmissionError("Failed to save the draft"),
  });
}

export function useUpdateSubmission(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    /** `silent`: the save is only the first half of "Submit for review". */
    mutationFn: (vars: { payload: SubmissionPayload; silent?: boolean }) =>
      updateSubmission(id, vars.payload),
    onSuccess: (submission, vars) => {
      queryClient.setQueryData(campusScoreKeys.submission(id), submission);
      refreshLists(queryClient);
      if (!vars.silent) toast.success("Changes saved");
    },
    onError: useSubmissionError("Failed to save your changes"),
  });
}

export function useDeleteSubmission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteSubmission,
    onSuccess: () => {
      // Not the detail query: its page is still open and would load a 404.
      refreshLists(queryClient);
      toast.success("Draft deleted");
    },
    onError: useSubmissionError("Failed to delete the draft"),
  });
}

export function useSubmitSubmission(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => submitSubmission(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: campusScoreKeys.all });
      toast.success("Sent for review");
    },
    onError: useSubmissionError("Failed to submit"),
  });
}
