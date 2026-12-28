import { apiClient, endpoints } from "@/api";
import {
  AdminMonthlyReviewListResponseSchema,
  AdminMonthlyReviewResponseSchema,
  MissingMonthlyReviewsResponseSchema,
  MissingTimesheetsResponseSchema,
  ReassignInternsResponseSchema,
  TeamDeactivateResponseSchema,
  TeamListResponseSchema,
  TeamResponseSchema,
  TimesheetResponseSchema,
} from "../schemas/api.schemas";
import { QuestionnaireResponseSchema } from "../schemas/task-karma.schemas";
import type {
  TAdminMonthlyReview,
  TBulkImportResponse,
  TCreateTaskPayload,
  TInternDetail,
  TLeaveRequest,
  TLeaveReviewPayload,
  TManageInternItem,
  TManageTask,
  TMissingMonthlyReviews,
  TMissingTimesheets,
  TMonthlyReviewReviewPayload,
  TOnboardInternPayload,
  TPaginatedData,
  TQuestionnaire,
  TReassignInternsPayload,
  TReassignInternsResponse,
  TTeam,
  TTeamPayload,
  TTimesheet,
  TUpdateInternPayload,
  TUpdateTaskPayload,
  TVerifyTaskPayload,
} from "../types";
import { buildQueryString, type TInternQueryParams } from "./intern.api";

export const manageInternsApi = {
  // ── Interns Management ─────────────────────────────────────
  getInternsList: async (
    params?: TInternQueryParams,
  ): Promise<TPaginatedData<TManageInternItem>> => {
    const qs = buildQueryString(params);
    return apiClient.get<TPaginatedData<TManageInternItem>>(
      `${endpoints.manageInterns.interns}${qs}`,
    );
  },

  getInternDetail: async (userId: string): Promise<TInternDetail> => {
    return apiClient.get<TInternDetail>(
      endpoints.manageInterns.internDetail(userId),
    );
  },

  onboardIntern: async (
    payload: TOnboardInternPayload,
  ): Promise<TManageInternItem> => {
    return apiClient.post<TManageInternItem>(
      endpoints.manageInterns.interns,
      payload,
    );
  },

  updateIntern: async (
    userId: string,
    payload: TUpdateInternPayload,
  ): Promise<TManageInternItem> => {
    return apiClient.patch<TManageInternItem>(
      endpoints.manageInterns.internDetail(userId),
      payload,
    );
  },

  deactivateIntern: async (userId: string, reason: string): Promise<void> => {
    await apiClient.delete(endpoints.manageInterns.internDetail(userId), {
      reason,
    });
  },

  reassignInterns: async (
    payload: TReassignInternsPayload,
  ): Promise<TReassignInternsResponse> => {
    const res = await apiClient.post(
      endpoints.manageInterns.reassign,
      payload,
      ReassignInternsResponseSchema,
    );
    return res.response;
  },

  // ── Teams ──────────────────────────────────────────────────
  getTeams: async (
    params?: TInternQueryParams,
  ): Promise<TPaginatedData<TTeam>> => {
    const qs = buildQueryString(params);
    const res = await apiClient.get(
      `${endpoints.manageInterns.teams}${qs}`,
      TeamListResponseSchema,
    );
    return res.response;
  },

  createTeam: async (payload: TTeamPayload): Promise<TTeam> => {
    const res = await apiClient.post(
      endpoints.manageInterns.teams,
      payload,
      TeamResponseSchema,
    );
    return res.response;
  },

  updateTeam: async (id: string, payload: TTeamPayload): Promise<TTeam> => {
    const res = await apiClient.patch(
      endpoints.manageInterns.teamDetail(id),
      payload,
      TeamResponseSchema,
    );
    return res.response;
  },

  deactivateTeam: async (
    id: string,
  ): Promise<{ ended_memberships: number }> => {
    const res = await apiClient.delete(
      endpoints.manageInterns.teamDetail(id),
      undefined,
      TeamDeactivateResponseSchema,
    );
    return res.response;
  },

  activateTeam: async (id: string): Promise<TTeam> => {
    const res = await apiClient.post(
      endpoints.manageInterns.teamActivate(id),
      {},
      TeamResponseSchema,
    );
    return res.response;
  },

  getInternsStatus: async (): Promise<Record<string, number>> => {
    return apiClient.get<Record<string, number>>(
      endpoints.manageInterns.status,
    );
  },

  exportInternsList: async (params?: TInternQueryParams): Promise<Blob> => {
    return apiClient.get<Blob>(
      `${endpoints.manageInterns.export}${buildQueryString(params)}`,
      undefined,
      { responseType: "blob" },
    );
  },

  // ── Task Management ────────────────────────────────────────
  getTasksList: async (
    params?: TInternQueryParams,
  ): Promise<TPaginatedData<TManageTask>> => {
    const qs = buildQueryString(params);
    return apiClient.get<TPaginatedData<TManageTask>>(
      `${endpoints.manageInterns.tasks}${qs}`,
    );
  },

  getTaskDetail: async (id: string): Promise<TManageTask> => {
    return apiClient.get<TManageTask>(endpoints.manageInterns.taskDetail(id));
  },

  createTask: async (payload: TCreateTaskPayload): Promise<void> => {
    await apiClient.post(endpoints.manageInterns.tasks, payload);
  },

  updateTask: async (
    id: string,
    payload: TUpdateTaskPayload,
  ): Promise<void> => {
    await apiClient.patch(endpoints.manageInterns.taskDetail(id), payload);
  },

  deleteTask: async (id: string): Promise<void> => {
    await apiClient.delete(endpoints.manageInterns.taskDetail(id));
  },

  verifyTask: async (
    id: string,
    payload: TVerifyTaskPayload,
  ): Promise<void> => {
    await apiClient.post(endpoints.manageInterns.taskVerify(id), payload);
  },

  sendBackTask: async (id: string, note: string): Promise<void> => {
    await apiClient.post(endpoints.manageInterns.taskSendBack(id), { note });
  },

  getQuestionnaire: async (): Promise<TQuestionnaire> => {
    const res = await apiClient.get(
      endpoints.manageInterns.taskQuestionnaire,
      QuestionnaireResponseSchema,
    );
    return res.response;
  },

  getTasksByIntern: async (
    muid: string,
    params?: TInternQueryParams,
  ): Promise<TPaginatedData<TManageTask>> => {
    const qs = buildQueryString(params);
    return apiClient.get<TPaginatedData<TManageTask>>(
      `${endpoints.manageInterns.tasksByIntern(muid)}${qs}`,
    );
  },

  // ── Leave Review ───────────────────────────────────────────
  getLeaveRequests: async (
    params?: TInternQueryParams,
  ): Promise<TPaginatedData<TLeaveRequest>> => {
    const qs = buildQueryString(params);
    return apiClient.get<TPaginatedData<TLeaveRequest>>(
      `${endpoints.manageInterns.leave}${qs}`,
    );
  },

  getLeaveDetail: async (id: string): Promise<TLeaveRequest> => {
    return apiClient.get<TLeaveRequest>(
      endpoints.manageInterns.leaveDetail(id),
    );
  },

  reviewLeave: async (
    id: string,
    payload: TLeaveReviewPayload,
  ): Promise<void> => {
    await apiClient.patch(endpoints.manageInterns.leaveReview(id), payload);
  },

  // ── Timesheets (no approval; review note only) ─────────────
  getTimesheetsList: async (
    params?: TInternQueryParams,
  ): Promise<TPaginatedData<TTimesheet>> => {
    const qs = buildQueryString(params);
    return apiClient.get<TPaginatedData<TTimesheet>>(
      `${endpoints.manageInterns.timesheetsReview}${qs}`,
    );
  },

  saveTimesheetReviewNote: async (
    id: string,
    review_note: string,
  ): Promise<TTimesheet> => {
    const res = await apiClient.patch(
      endpoints.manageInterns.timesheetReview(id),
      { review_note },
      TimesheetResponseSchema,
    );
    return res.response;
  },

  // ── Missing reports ────────────────────────────────────────
  getMissingTimesheets: async (
    params?: TInternQueryParams,
  ): Promise<TMissingTimesheets> => {
    const res = await apiClient.get(
      `${endpoints.manageInterns.missingTimesheets}${buildQueryString(params)}`,
      MissingTimesheetsResponseSchema,
    );
    return res.response;
  },

  exportMissingTimesheets: async (
    params: TInternQueryParams,
  ): Promise<Blob> => {
    return apiClient.get<Blob>(
      `${endpoints.manageInterns.missingTimesheetsExport}${buildQueryString(params)}`,
      undefined,
      { responseType: "blob" },
    );
  },

  getMissingMonthlyReviews: async (
    params?: TInternQueryParams,
  ): Promise<TMissingMonthlyReviews> => {
    const res = await apiClient.get(
      `${endpoints.manageInterns.missingMonthlyReviews}${buildQueryString(params)}`,
      MissingMonthlyReviewsResponseSchema,
    );
    return res.response;
  },

  exportMissingMonthlyReviews: async (
    params: TInternQueryParams,
  ): Promise<Blob> => {
    return apiClient.get<Blob>(
      `${endpoints.manageInterns.missingMonthlyReviewsExport}${buildQueryString(params)}`,
      undefined,
      { responseType: "blob" },
    );
  },

  // ── Monthly Review ─────────────────────────────────────────
  getMonthlyReviews: async (
    params?: TInternQueryParams,
  ): Promise<TPaginatedData<TAdminMonthlyReview>> => {
    const qs = buildQueryString(params);
    const res = await apiClient.get(
      `${endpoints.manageInterns.monthlyReviews}${qs}`,
      AdminMonthlyReviewListResponseSchema,
    );
    return res.response;
  },

  /** Approve or reject a `PENDING` review, or revert an `APPROVED` one. */
  reviewMonthlyReview: async (
    id: string,
    payload: TMonthlyReviewReviewPayload,
  ): Promise<TAdminMonthlyReview> => {
    const res = await apiClient.patch(
      endpoints.manageInterns.monthlyReviewDetail(id),
      payload,
      AdminMonthlyReviewResponseSchema,
    );
    return res.response;
  },

  downloadImportTemplate: async (): Promise<Blob> => {
    return apiClient.get<Blob>(
      endpoints.manageInterns.importTemplate,
      undefined,
      { responseType: "blob" },
    );
  },

  bulkImportInterns: async (file: File): Promise<TBulkImportResponse> => {
    const formData = new FormData();
    formData.append("excel_file", file);
    return apiClient.post<TBulkImportResponse>(
      endpoints.manageInterns.bulkImport,
      formData,
      undefined,
      { isFormData: true },
    );
  },
};
