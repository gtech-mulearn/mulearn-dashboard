import type { SubmissionListParams } from "../api";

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
};
