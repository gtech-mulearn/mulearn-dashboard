import { apiClient } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import {
  CampusScoreLogListResponseSchema,
  CvpTaskDetailResponseSchema,
  type CvpTaskFormValues,
  CvpTaskListResponseSchema,
  CvpTaskResponseSchema,
  type ReviewAction,
  ReviewListResponseSchema,
  ReviewResponseSchema,
  SubmissionStatusResponseSchema,
} from "../schemas";
import { withQuery } from "./query";

interface PageParams {
  pageIndex: number;
  perPage: number;
}

export interface ReviewListParams extends PageParams {
  /** Comma-separated; empty means waiting for review. */
  status?: string;
  submission_type?: string;
  ig_id?: string;
  date_from?: string;
  date_to?: string;
  search?: string;
  sortBy?: string;
}

export interface CvpTaskListParams extends PageParams {
  status?: string;
  search?: string;
  sortBy?: string;
}

export interface LogListParams extends PageParams {
  entity_name?: string;
  action_type?: string;
  actor?: string;
  date_from?: string;
  date_to?: string;
}

export async function listReviews(params: ReviewListParams) {
  const res = await apiClient.get(
    withQuery(endpoints.campusScore.reviewList, params),
    ReviewListResponseSchema,
  );
  return res.response;
}

export async function getReview(id: string) {
  const res = await apiClient.get(
    endpoints.campusScore.review(id),
    ReviewResponseSchema,
  );
  return res.response;
}

export async function reviewSubmission(
  id: string,
  action: ReviewAction,
  note: string,
) {
  const res = await apiClient.post(
    endpoints.campusScore.reviewAction(id, action),
    { note: note || null },
    SubmissionStatusResponseSchema,
  );
  return res.response;
}

export async function listCvpTasks(params: CvpTaskListParams) {
  const res = await apiClient.get(
    withQuery(endpoints.campusScore.cvpTasks, params),
    CvpTaskListResponseSchema,
  );
  return res.response;
}

export async function getCvpTask(id: string) {
  const res = await apiClient.get(
    endpoints.campusScore.cvpTask(id),
    CvpTaskDetailResponseSchema,
  );
  return res.response;
}

/** Creates without an id, edits with one. */
export async function saveCvpTask(
  id: string | undefined,
  values: Partial<CvpTaskFormValues>,
) {
  const { cvpTask, cvpTasks } = endpoints.campusScore;
  const res = id
    ? await apiClient.patch(cvpTask(id), values, CvpTaskResponseSchema)
    : await apiClient.post(cvpTasks, values, CvpTaskResponseSchema);
  return res.response;
}

export async function deleteCvpTask(id: string) {
  await apiClient.delete(endpoints.campusScore.cvpTask(id));
}

export async function listLogs(params: LogListParams) {
  const res = await apiClient.get(
    withQuery(endpoints.campusScore.logs, params),
    CampusScoreLogListResponseSchema,
  );
  return res.response;
}
