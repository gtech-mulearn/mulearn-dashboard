"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { useUserInfo } from "@/features/auth/hooks";
import { getApiResponseError } from "@/hooks/use-get-error";
import { ROLES } from "@/lib/auth/roles";
import { appraisalApi, type TInternQueryParams } from "../api";
import type { TApproveTaskPayload } from "../types";
import { internKeys } from "./query-keys";

/** Only Appraisers approve and return; an Admin without the role reads and reverts. */
export function useIsAppraiser() {
  const { data: userInfo } = useUserInfo();
  return (
    Array.isArray(userInfo?.roles) &&
    (userInfo.roles as string[]).includes(ROLES.APPRAISER)
  );
}

export function useAppraisalQueue(params: TInternQueryParams) {
  return useQuery({
    queryKey: internKeys.appraisalQueue(params),
    queryFn: () => appraisalApi.getQueue(params),
    placeholderData: keepPreviousData,
  });
}

export function useAppraisalLeadReport(params: TInternQueryParams) {
  return useQuery({
    queryKey: internKeys.appraisalLeadReport(params),
    queryFn: () => appraisalApi.getLeadReport(params),
  });
}

/** Admins and Appraisers only: pass `enabled = false` for Leads. */
export function useAppraisalOverdueCount(enabled: boolean) {
  return useQuery({
    queryKey: internKeys.appraisalOverdueCount(),
    queryFn: () => appraisalApi.getOverdueCount(),
    enabled,
  });
}

/** On an error the queue is reloaded too: someone else may have acted on the task. */
function useAppraisalMutation<TVars, TData>(
  mutationFn: (vars: TVars) => Promise<TData>,
  fallback: string,
  getSuccess?: (data: TData) => string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (data) => {
      if (getSuccess) toast.success(getSuccess(data));
    },
    onError: (error) => {
      toast.error(getApiResponseError(error, { fallback }));
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: internKeys.manage() }),
  });
}

export function useApproveTask() {
  return useAppraisalMutation(
    ({ id, payload }: { id: string; payload: TApproveTaskPayload }) =>
      appraisalApi.approve(id, payload),
    "Failed to approve task",
    (data) => `Task appraised. ${data.karma} karma credited.`,
  );
}

export function useReturnTask() {
  return useAppraisalMutation(
    ({ id, note }: { id: string; note: string }) =>
      appraisalApi.returnToLead(id, note),
    "Failed to return task",
    () => "Task returned to the Lead.",
  );
}

/** No success toast: the caller shows what was approved and what was skipped. */
export function useBulkApproveTasks() {
  return useAppraisalMutation(
    (taskIds: string[]) => appraisalApi.bulkApprove(taskIds),
    "Failed to approve tasks",
  );
}

export function useRevertAppraisal() {
  return useAppraisalMutation(
    ({ id, reason }: { id: string; reason: string }) =>
      appraisalApi.revert(id, reason),
    "Failed to revert appraisal",
    (data) => `Appraisal reverted. ${data.karma_removed} karma taken back.`,
  );
}
