import type {
  TInternActivityLog,
  TInternTask,
  TInternTaskStatus,
  TPaginatedData,
  TReviewer,
  TTeamRef,
} from "./api.types";
import type {
  TLateReasonStatus,
  TTaskComplexity,
  TTaskKarmaFields,
  TTaskRating,
  TTaskReviewFields,
} from "./task-karma.types";

/** Row of `manage-interns/tasks/`. */
export interface TManageTask extends TInternTask, TTaskReviewFields {
  /** Interns get only an id for this, so it isn't on `TInternTask`. */
  verified_by: TReviewer | null;
}

export type TAppraisalFlag =
  | "COMPLEXITY_OVERRIDDEN"
  | "LATE"
  | "NO_QUESTIONNAIRE"
  | "LEAD_RATING_NOT_GOOD";

/** Row of `manage-interns/appraisal/`. */
export interface TAppraisalTask extends TTaskKarmaFields, TTaskReviewFields {
  id: string;
  title: string;
  description: string;
  category: string;
  hashtag: string | null;
  complexity: TTaskComplexity;
  status: TInternTaskStatus;
  output_link: string | null;
  deadline: string | null;
  karma_awarded: number | null;
  intern: TReviewer | null;
  team: TTeamRef | null;
  verified_by: TReviewer | null;
  week: {
    year: number;
    month: number;
    week: number;
    start: string;
    end: string;
    appraise_by: string;
  };
  flags: TAppraisalFlag[];
  /** The intern's whole week, for information. */
  week_total: { appraised_tasks: number; karma: number; pending_tasks: number };
  /** Null once appraised. */
  days_waiting: number | null;
  is_overdue: boolean;
  can_appraise: boolean;
  blocked_reason: string | null;
  /** No current Appraiser may appraise this task. */
  needs_another_appraiser: boolean;
}

/** `reason` is required when something the Lead set changes. */
export interface TApproveTaskPayload {
  rating: TTaskRating;
  complexity?: TTaskComplexity;
  late_reason_status?: TLateReasonStatus;
  reason?: string;
}

export interface TBulkApproveResponse {
  approved: { task_id: string; karma: number }[];
  skipped: { task_id: string; reason: string }[];
}

export interface TLeadReportRow {
  lead: TReviewer;
  appraised: number;
  adjusted: number;
  /** Complexity raised / lowered by an Appraiser. */
  raised: number;
  lowered: number;
}

export interface TOverdueCount {
  pending: number;
  overdue: number;
}

export interface TVerifyTaskPayload {
  late_reason_status?: TLateReasonStatus;
  suggested_rating?: TTaskRating;
  comment?: string;
}

/** A verified task whose karma isn't credited yet. */
export interface TPendingAppraisal {
  task_id: string;
  task_title: string;
  hashtag: string | null;
  /** About how much it will earn. */
  pending_karma: number;
  submitted_at: string;
}

/** `intern/overview/activity/` */
export interface TInternActivity extends TPaginatedData<TInternActivityLog> {
  /** Not paginated. */
  pending_appraisal: TPendingAppraisal[];
}
