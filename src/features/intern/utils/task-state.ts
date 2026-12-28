import type { TInternTask, TInternTaskStatus } from "../types";

export type TTaskState =
  | Exclude<TInternTaskStatus, "WAITING_FOR_REVIEW" | "COMPLETED">
  | "WAITING_FOR_LEAD"
  | "RETURNED"
  | "WAITING_FOR_APPRAISAL"
  | "APPRAISED"
  | "VERIFIED";

export type TTaskStateInput = Pick<
  TInternTask,
  "status" | "is_verified" | "appraisal_status"
>;

/** Handed in: only the Lead can move it on. */
export function isSubmittedStatus(status: string): boolean {
  return status === "WAITING_FOR_REVIEW" || status === "COMPLETED";
}

/** Submitted and waiting for the Lead, including one the Appraiser returned. */
export function isAwaitingLead(task: TTaskStateInput): boolean {
  return !task.is_verified && isSubmittedStatus(task.status);
}

/** `status` alone isn't enough to know where a task is. */
export function getTaskState(task: TTaskStateInput): TTaskState {
  if (task.is_verified) {
    if (task.appraisal_status === "APPROVED") return "APPRAISED";
    return task.appraisal_status ? "WAITING_FOR_APPRAISAL" : "VERIFIED";
  }
  if (task.status === "WAITING_FOR_REVIEW" || task.status === "COMPLETED") {
    return task.appraisal_status === "RETURNED"
      ? "RETURNED"
      : "WAITING_FOR_LEAD";
  }
  return task.status;
}

export const TASK_STATE_LABELS: Record<TTaskState, string> = {
  NOT_STARTED: "Not Started",
  IN_PROGRESS: "In Progress",
  ON_HOLD: "On Hold",
  OVERDUE: "Overdue",
  WAITING_FOR_LEAD: "Waiting for Lead",
  RETURNED: "Returned by Appraiser",
  WAITING_FOR_APPRAISAL: "Waiting for Appraisal",
  APPRAISED: "Appraised",
  VERIFIED: "Verified",
};
