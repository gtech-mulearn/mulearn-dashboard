export type TTaskComplexity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type TTaskRating = "NEEDS_IMPROVEMENT" | "GOOD" | "EXCELLENT";
export type TLateReasonStatus = "ACCEPTED" | "NOT_ACCEPTED";
export type TAppraisalStatus = "PENDING" | "APPROVED" | "RETURNED";

/** Points per question key. */
export type TComplexityAnswers = Record<string, number>;

/** `manage-interns/tasks/questionnaire/` */
export interface TQuestionnaire {
  version: number;
  max_score: number;
  questions: {
    key: string;
    question: string;
    options: { points: number; label: string }[];
  }[];
  /** Lowest band first. */
  bands: { max_score: number; complexity: TTaskComplexity }[];
  limits: {
    question: string;
    points: number;
    min_complexity?: TTaskComplexity;
    max_complexity?: TTaskComplexity;
  }[];
  /** Lowest level first. */
  levels: TTaskComplexity[];
  max_override_levels: number;
}

/** `POST manage-interns/appraisal/<task_id>/approve/` */
export interface TApproveTaskResponse {
  karma: number;
  complexity: TTaskComplexity;
  rating: TTaskRating;
  days_late: number;
  /** Percent taken off. */
  late_cut: number;
  is_adjusted: boolean;
}

/** What the Appraiser decided. */
export interface TTaskAppraisal extends TApproveTaskResponse {
  adjustment_reason: string | null;
  appraised_at: string;
}

/** Karma fields every task response has. */
export interface TTaskKarmaFields {
  /** Null on tasks from before the questionnaire. */
  acceptance_criteria: string | null;
  submitted_at: string | null;
  late_reason: string | null;
  late_reason_status: TLateReasonStatus | null;
  /** Null until verified, and on tasks verified before appraisals existed. */
  appraisal_status: TAppraisalStatus | null;
  /** Approved leave is already taken off. 0 until submitted. */
  days_late: number;
  /** Submitting today needs a `late_reason`. */
  late_reason_required: boolean;
  is_locked: boolean;
  /** An estimate; only while waiting for appraisal. */
  pending_karma: number | null;
  appraisal: TTaskAppraisal | null;
}

/** Questionnaire and review fields only Leads and Appraisers see. */
export interface TTaskReviewFields {
  complexity_answers: TComplexityAnswers | null;
  complexity_score: number | null;
  suggested_complexity: TTaskComplexity | null;
  complexity_override_reason: string | null;
  /** Null on tasks from before the questionnaire. */
  questionnaire_version: number | null;
  /** The first deadline, if the Lead moved it. */
  original_deadline: string | null;
  lead_suggested_rating: TTaskRating | null;
  lead_comment: string | null;
  /** The Appraiser's note on a return, or the Admin's reason after a revert. */
  appraisal_note: string | null;
}
