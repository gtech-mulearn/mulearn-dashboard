/**
 * Intern API response schemas (teams + monthly reviews).
 *
 * 📍 src/features/intern/schemas/api.schemas.ts
 *
 * Annotated with the matching `T*` type so schema and type cannot drift.
 * Wrapped in the Django envelope; callers unwrap `.response`.
 */

import { z } from "zod";
import { ApiResponseSchema } from "@/lib/schemas/api-response";
import type {
  TAdminMonthlyReview,
  TMissingMonthlyReviews,
  TMissingTimesheets,
  TMonthlyReview,
  TMonthlyReviewCurrent,
  TMonthlyReviewPrefill,
  TMonthlyReviewWindow,
  TMyTeamMembers,
  TPagination,
  TReassignInternsResponse,
  TReviewer,
  TTeam,
  TTeamRef,
  TTimesheet,
} from "../types";

const PaginationSchema: z.ZodType<TPagination> = z.object({
  count: z.number(),
  totalPages: z.number(),
  isNext: z.boolean(),
  isPrev: z.boolean(),
  nextPage: z.number().nullable(),
});

export const paginated = <T extends z.ZodTypeAny>(item: T) =>
  z.object({ data: z.array(item), pagination: PaginationSchema });

const MonthlyReviewStatusSchema = z.enum(["PENDING", "APPROVED", "REJECTED"]);
export const TaskStatusSchema = z.enum([
  "NOT_STARTED",
  "IN_PROGRESS",
  "COMPLETED",
  "WAITING_FOR_REVIEW",
  "ON_HOLD",
  "OVERDUE",
]);
const InternStatusSchema = z.enum([
  "ACTIVE",
  "AT_RISK",
  "ON_LEAVE",
  "INACTIVE",
]);

export const TeamRefSchema: z.ZodType<TTeamRef> = z.object({
  id: z.string(),
  name: z.string(),
  code: z.string(),
  is_active: z.boolean().optional(),
});

export const ReviewerSchema: z.ZodType<TReviewer> = z.object({
  id: z.string(),
  full_name: z.string(),
  muid: z.string(),
});

const TeamSchema: z.ZodType<TTeam> = z.object({
  id: z.string(),
  name: z.string(),
  code: z.string(),
  description: z.string().nullable(),
  is_active: z.boolean(),
  deactivated_at: z.string().nullable(),
  member_count: z.number(),
  active_member_count: z.number(),
  leads: z.array(
    z.object({
      full_name: z.string(),
      muid: z.string(),
      profile_pic: z.string().nullable(),
    }),
  ),
  created_at: z.string(),
  updated_at: z.string(),
});

const MonthlyReviewWindowShape = {
  window_open: z.boolean(),
  year: z.number(),
  month: z.number(),
  month_name: z.string(),
  period_start: z.string(),
  period_end: z.string(),
  opens_on: z.string(),
  closes_on: z.string(),
};

const MonthlyReviewWindowSchema: z.ZodType<TMonthlyReviewWindow> = z.object(
  MonthlyReviewWindowShape,
);

const MonthlyReviewShape = {
  id: z.string(),
  year: z.number(),
  month: z.number(),
  period_start: z.string(),
  period_end: z.string(),
  team: TeamRefSchema.nullable(),
  tasks_completed: z.array(
    z.object({
      task_id: z.string(),
      title: z.string(),
      category: z.string(),
      complexity: z.string(),
      deadline: z.string(),
      final_status: z.string(),
      output_link: z.string().nullable(),
    }),
  ),
  monthly_review: z.string(),
  task_remarks: z.object({
    rating: z.number().nullable(),
    learnings: z.string().nullable(),
    challenges_faced: z.string().nullable(),
    next_month_plan: z.string().nullable(),
  }),
  blockers: z.string().nullable(),
  leave_days: z.number(),
  suggestions: z.string().nullable(),
  status: MonthlyReviewStatusSchema,
  review_note: z.string().nullable(),
  reviewed_by: ReviewerSchema.nullable(),
  reviewed_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
};

const MonthlyReviewSchema: z.ZodType<TMonthlyReview> =
  z.object(MonthlyReviewShape);

const AdminMonthlyReviewSchema: z.ZodType<TAdminMonthlyReview> = z.object({
  ...MonthlyReviewShape,
  user_id: z.string(),
  user_name: z.string(),
  muid: z.string(),
});

const MonthlyReviewPrefillSchema: z.ZodType<TMonthlyReviewPrefill> = z.object({
  ...MonthlyReviewWindowShape,
  existing_review: z
    .object({
      id: z.string(),
      status: MonthlyReviewStatusSchema,
      review_note: z.string().nullable(),
    })
    .nullable(),
  leave_days: z.number(),
  tasks: z.array(
    z.object({
      task_id: z.string(),
      title: z.string(),
      category: z.string(),
      complexity: z.string(),
      deadline: z.string(),
      status: z.string(),
      output_link: z.string().nullable(),
    }),
  ),
});

const MonthlyReviewCurrentSchema: z.ZodType<TMonthlyReviewCurrent> = z.object({
  window: MonthlyReviewWindowSchema,
  review: MonthlyReviewSchema.nullable(),
});

const MyTeamMembersSchema: z.ZodType<TMyTeamMembers> = paginated(
  z.object({
    full_name: z.string(),
    muid: z.string(),
    profile_pic: z.string().nullable(),
    is_lead: z.boolean(),
  }),
).extend({ team: TeamRefSchema });

const MissingMonthlyReviewsSchema: z.ZodType<TMissingMonthlyReviews> =
  paginated(
    z.object({
      user: z.string(),
      full_name: z.string(),
      muid: z.string(),
      team: TeamRefSchema.nullable(),
      status: InternStatusSchema,
      leave_days: z.number(),
    }),
  ).extend({
    year: z.number(),
    month: z.number(),
    window_open: z.boolean(),
  });

const TimesheetSchema: z.ZodType<TTimesheet> = z.object({
  id: z.string(),
  entry_date: z.string(),
  task: z
    .array(
      z.object({
        task_id: z.string(),
        title: z.string(),
        status: TaskStatusSchema,
        remark: z.string().nullable(),
      }),
    )
    .nullable(),
  description: z.string(),
  hours: z.string(),
  blockers: z.string().nullable(),
  end_of_day_note: z.string().nullable(),
  edit_reason: z.string().nullable(),
  review_note: z.string().nullable(),
  reviewed_by: ReviewerSchema.nullable(),
  reviewed_at: z.string().nullable(),
  team: TeamRefSchema.nullable(),
  is_current_team: z.boolean().optional(),
  created_at: z.string(),
  user_id: z.string().optional(),
  user_name: z.string().optional(),
  muid: z.string().optional(),
});

const MissingTimesheetsSchema: z.ZodType<TMissingTimesheets> = paginated(
  z.object({
    user: z.string(),
    full_name: z.string(),
    muid: z.string(),
    team: TeamRefSchema.nullable(),
    status: InternStatusSchema,
    on_leave: z.boolean(),
    leave_type: z.string().nullable(),
  }),
).extend({
  date: z.string(),
  is_weekend: z.boolean(),
  can_still_submit: z.boolean(),
});

const ReassignInternsSchema: z.ZodType<TReassignInternsResponse> = z.object({
  moved_count: z.number(),
  already_in_team: z.array(z.string()),
  leads_moved: z.array(
    z.object({
      full_name: z.string(),
      muid: z.string(),
      from_team: z.string(),
    }),
  ),
});

// ── Envelopes ────────────────────────────────────────────────

export const TeamResponseSchema = ApiResponseSchema(TeamSchema);
export const TeamListResponseSchema = ApiResponseSchema(paginated(TeamSchema));
export const TeamRefListResponseSchema = ApiResponseSchema(
  z.array(TeamRefSchema),
);
export const TeamDeactivateResponseSchema = ApiResponseSchema(
  z.object({ ended_memberships: z.number() }),
);
export const MyTeamMembersResponseSchema =
  ApiResponseSchema(MyTeamMembersSchema);

export const MonthlyReviewResponseSchema =
  ApiResponseSchema(MonthlyReviewSchema);
export const MonthlyReviewListResponseSchema = ApiResponseSchema(
  paginated(MonthlyReviewSchema),
);
export const MonthlyReviewPrefillResponseSchema = ApiResponseSchema(
  MonthlyReviewPrefillSchema,
);
export const MonthlyReviewCurrentResponseSchema = ApiResponseSchema(
  MonthlyReviewCurrentSchema,
);
export const AdminMonthlyReviewResponseSchema = ApiResponseSchema(
  AdminMonthlyReviewSchema,
);
export const AdminMonthlyReviewListResponseSchema = ApiResponseSchema(
  paginated(AdminMonthlyReviewSchema),
);
export const MissingMonthlyReviewsResponseSchema = ApiResponseSchema(
  MissingMonthlyReviewsSchema,
);
export const TimesheetResponseSchema = ApiResponseSchema(TimesheetSchema);
export const MissingTimesheetsResponseSchema = ApiResponseSchema(
  MissingTimesheetsSchema,
);
export const ReassignInternsResponseSchema = ApiResponseSchema(
  ReassignInternsSchema,
);
