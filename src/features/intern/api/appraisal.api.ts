import { apiClient, endpoints } from "@/api";
import {
  AppraisalListResponseSchema,
  ApproveTaskResponseSchema,
  BulkApproveResponseSchema,
  LeadReportResponseSchema,
  OverdueCountResponseSchema,
  RevertAppraisalResponseSchema,
} from "../schemas/task-karma.schemas";
import type {
  TAppraisalTask,
  TApproveTaskPayload,
  TApproveTaskResponse,
  TBulkApproveResponse,
  TLeadReportRow,
  TOverdueCount,
  TPaginatedData,
} from "../types";
import { buildQueryString, type TInternQueryParams } from "./intern.api";

/** Appraisers approve and return; Admins read and revert. */
export const appraisalApi = {
  getQueue: async (
    params?: TInternQueryParams,
  ): Promise<TPaginatedData<TAppraisalTask>> => {
    const res = await apiClient.get(
      `${endpoints.manageInterns.appraisal}${buildQueryString(params)}`,
      AppraisalListResponseSchema,
    );
    return res.response;
  },

  approve: async (
    taskId: string,
    payload: TApproveTaskPayload,
  ): Promise<TApproveTaskResponse> => {
    const res = await apiClient.post(
      endpoints.manageInterns.appraisalApprove(taskId),
      payload,
      ApproveTaskResponseSchema,
    );
    return res.response;
  },

  returnToLead: async (taskId: string, note: string): Promise<void> => {
    await apiClient.post(endpoints.manageInterns.appraisalReturn(taskId), {
      note,
    });
  },

  /** Approves each task as Good; flagged or blocked ones come back in `skipped`. */
  bulkApprove: async (task_ids: string[]): Promise<TBulkApproveResponse> => {
    const res = await apiClient.post(
      endpoints.manageInterns.appraisalBulkApprove,
      { task_ids },
      BulkApproveResponseSchema,
    );
    return res.response;
  },

  revert: async (
    taskId: string,
    reason: string,
  ): Promise<{ karma_removed: number }> => {
    const res = await apiClient.post(
      endpoints.manageInterns.appraisalRevert(taskId),
      { reason },
      RevertAppraisalResponseSchema,
    );
    return res.response;
  },

  getLeadReport: async (
    params?: TInternQueryParams,
  ): Promise<TLeadReportRow[]> => {
    const res = await apiClient.get(
      `${endpoints.manageInterns.appraisalLeadReport}${buildQueryString(params)}`,
      LeadReportResponseSchema,
    );
    return res.response;
  },

  getOverdueCount: async (): Promise<TOverdueCount> => {
    const res = await apiClient.get(
      endpoints.manageInterns.appraisalOverdueCount,
      OverdueCountResponseSchema,
    );
    return res.response;
  },
};
