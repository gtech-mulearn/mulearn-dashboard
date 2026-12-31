import { apiClient } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import type { SubmissionPayload } from "../lib/submission-form";
import {
  LinkableEventsResponseSchema,
  LinkableMeetingsResponseSchema,
  OpenCvpTasksResponseSchema,
  SubmissionCreatedResponseSchema,
  SubmissionListResponseSchema,
  SubmissionResponseSchema,
  SubmissionStatusResponseSchema,
  type SubmissionType,
  TimelineResponseSchema,
} from "../schemas";
import { withQuery } from "./query";

export interface SubmissionListParams {
  submission_type?: string;
  status?: string;
  search?: string;
  sortBy?: string;
  pageIndex: number;
  perPage: number;
}

export async function listSubmissions(params: SubmissionListParams) {
  const res = await apiClient.get(
    withQuery(endpoints.campusScore.submissions, params),
    SubmissionListResponseSchema,
  );
  return res.response;
}

export async function getSubmission(id: string) {
  const res = await apiClient.get(
    endpoints.campusScore.submission(id),
    SubmissionResponseSchema,
  );
  return res.response;
}

export async function createSubmission(
  type: SubmissionType,
  payload: SubmissionPayload,
) {
  const res = await apiClient.post(
    endpoints.campusScore.submissions,
    { submission_type: type, ...payload },
    SubmissionCreatedResponseSchema,
  );
  return res.response;
}

export async function updateSubmission(id: string, payload: SubmissionPayload) {
  const res = await apiClient.patch(
    endpoints.campusScore.submission(id),
    payload,
    SubmissionResponseSchema,
  );
  return res.response;
}

export async function deleteSubmission(id: string) {
  await apiClient.delete(endpoints.campusScore.submission(id));
}

export async function submitSubmission(id: string) {
  const res = await apiClient.post(
    endpoints.campusScore.submit(id),
    undefined,
    SubmissionStatusResponseSchema,
  );
  return res.response;
}

export async function getTimeline(id: string) {
  const res = await apiClient.get(
    endpoints.campusScore.timeline(id),
    TimelineResponseSchema,
  );
  return res.response.data;
}

const LINKABLE_PAGE = { pageIndex: 1, perPage: 20 };

export async function listLinkableMeetings(search: string) {
  const res = await apiClient.get(
    withQuery(endpoints.campusScore.linkableMeetings, {
      search,
      ...LINKABLE_PAGE,
    }),
    LinkableMeetingsResponseSchema,
  );
  return res.response.data;
}

export async function listLinkableEvents(search: string) {
  const res = await apiClient.get(
    withQuery(endpoints.campusScore.linkableEvents, {
      search,
      ...LINKABLE_PAGE,
    }),
    LinkableEventsResponseSchema,
  );
  return res.response.data;
}

export async function listOpenCvpTasks() {
  const res = await apiClient.get(
    endpoints.campusScore.openCvpTasks,
    OpenCvpTasksResponseSchema,
  );
  return res.response.data;
}
