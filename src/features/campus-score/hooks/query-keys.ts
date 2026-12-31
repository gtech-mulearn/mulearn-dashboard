import type {
  CvpTaskListParams,
  LogListParams,
  ReviewListParams,
  SubmissionListParams,
} from "../api";

export const campusScoreKeys = {
  all: ["campus-score"] as const,

  // Campus Lead
  submissions: () => [...campusScoreKeys.all, "submissions"] as const,
  submissionLists: () => [...campusScoreKeys.submissions(), "list"] as const,
  submissionList: (params: SubmissionListParams) =>
    [...campusScoreKeys.submissionLists(), params] as const,
  submission: (id: string) =>
    [...campusScoreKeys.submissions(), "detail", id] as const,
  timeline: (id: string) =>
    [...campusScoreKeys.submissions(), "timeline", id] as const,
  /** Records still free to link; every save or delete can change them. */
  linkable: () => [...campusScoreKeys.all, "linkable"] as const,
  linkableMeetings: (search: string) =>
    [...campusScoreKeys.linkable(), "meetings", search] as const,
  linkableEvents: (search: string) =>
    [...campusScoreKeys.linkable(), "events", search] as const,
  openCvpTasks: () => [...campusScoreKeys.linkable(), "cvp-tasks"] as const,

  // Reviewers
  reviewList: (params: ReviewListParams) =>
    [...campusScoreKeys.all, "review", "list", params] as const,
  review: (id: string) =>
    [...campusScoreKeys.all, "review", "detail", id] as const,
  cvpTaskLists: () => [...campusScoreKeys.all, "cvp", "list"] as const,
  cvpTaskList: (params: CvpTaskListParams) =>
    [...campusScoreKeys.cvpTaskLists(), params] as const,
  cvpTask: (id: string) =>
    [...campusScoreKeys.all, "cvp", "detail", id] as const,
  logs: () => [...campusScoreKeys.all, "logs"] as const,
  logList: (params: LogListParams) =>
    [...campusScoreKeys.logs(), params] as const,
};
