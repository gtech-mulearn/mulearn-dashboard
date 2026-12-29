/**
 * Response schemas for the complexity questionnaire and the appraisal step.
 *
 * 📍 src/features/intern/schemas/task-karma.schemas.ts
 */

import { z } from "zod";
import { ApiResponseSchema } from "@/lib/schemas/api-response";
import type {
  TAppraisalTask,
  TApproveTaskResponse,
  TBulkApproveResponse,
  TLeadReportRow,
  TOverdueCount,
  TQuestionnaire,
} from "../types";
import {
  paginated,
  ReviewerSchema,
  TaskStatusSchema,
  TeamRefSchema,
} from "./api.schemas";

const ComplexitySchema = z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]);
const RatingSchema = z.enum(["NEEDS_IMPROVEMENT", "GOOD", "EXCELLENT"]);

const QuestionnaireSchema: z.ZodType<TQuestionnaire> = z.object({
  version: z.number(),
  max_score: z.number(),
  questions: z.array(
    z.object({
      key: z.string(),
      question: z.string(),
      options: z.array(z.object({ points: z.number(), label: z.string() })),
    }),
  ),
  bands: z.array(
    z.object({ max_score: z.number(), complexity: ComplexitySchema }),
  ),
  limits: z.array(
    z.object({
      question: z.string(),
      points: z.number(),
      min_complexity: ComplexitySchema.optional(),
      max_complexity: ComplexitySchema.optional(),
    }),
  ),
  levels: z.array(ComplexitySchema),
  max_override_levels: z.number(),
});

const ApprovalShape = {
  karma: z.number(),
  complexity: ComplexitySchema,
  rating: RatingSchema,
  days_late: z.number(),
  late_cut: z.number(),
  is_adjusted: z.boolean(),
};

const ApproveTaskSchema: z.ZodType<TApproveTaskResponse> =
  z.object(ApprovalShape);

const AppraisalTaskSchema: z.ZodType<TAppraisalTask> = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  category: z.string(),
  hashtag: z.string().nullable(),
  complexity: ComplexitySchema,
  status: TaskStatusSchema,
  output_link: z.string().nullable(),
  deadline: z.string().nullable(),
  karma_awarded: z.number().nullable(),
  intern: ReviewerSchema.nullable(),
  team: TeamRefSchema.nullable(),
  verified_by: ReviewerSchema.nullable(),
  acceptance_criteria: z.string().nullable(),
  submitted_at: z.string().nullable(),
  late_reason: z.string().nullable(),
  late_reason_status: z.enum(["ACCEPTED", "NOT_ACCEPTED"]).nullable(),
  appraisal_status: z.enum(["PENDING", "APPROVED", "RETURNED"]).nullable(),
  days_late: z.number(),
  late_reason_required: z.boolean(),
  is_locked: z.boolean(),
  pending_karma: z.number().nullable(),
  appraisal: z
    .object({
      ...ApprovalShape,
      adjustment_reason: z.string().nullable(),
      appraised_at: z.string(),
    })
    .nullable(),
  complexity_answers: z.record(z.string(), z.number()).nullable(),
  complexity_score: z.number().nullable(),
  suggested_complexity: ComplexitySchema.nullable(),
  complexity_override_reason: z.string().nullable(),
  questionnaire_version: z.number().nullable(),
  original_deadline: z.string().nullable(),
  lead_suggested_rating: RatingSchema.nullable(),
  lead_comment: z.string().nullable(),
  appraisal_note: z.string().nullable(),
  week: z.object({
    year: z.number(),
    month: z.number(),
    week: z.number(),
    start: z.string(),
    end: z.string(),
    appraise_by: z.string(),
  }),
  flags: z.array(
    z.enum([
      "COMPLEXITY_OVERRIDDEN",
      "LATE",
      "NO_QUESTIONNAIRE",
      "LEAD_RATING_NOT_GOOD",
    ]),
  ),
  week_total: z.object({
    appraised_tasks: z.number(),
    karma: z.number(),
    pending_tasks: z.number(),
  }),
  days_waiting: z.number().nullable(),
  is_overdue: z.boolean(),
  can_appraise: z.boolean(),
  blocked_reason: z.string().nullable(),
  needs_another_appraiser: z.boolean(),
});

const BulkApproveSchema: z.ZodType<TBulkApproveResponse> = z.object({
  approved: z.array(z.object({ task_id: z.string(), karma: z.number() })),
  skipped: z.array(z.object({ task_id: z.string(), reason: z.string() })),
});

const LeadReportRowSchema: z.ZodType<TLeadReportRow> = z.object({
  lead: ReviewerSchema,
  appraised: z.number(),
  adjusted: z.number(),
  raised: z.number(),
  lowered: z.number(),
});

const OverdueCountSchema: z.ZodType<TOverdueCount> = z.object({
  pending: z.number(),
  overdue: z.number(),
});

export const QuestionnaireResponseSchema =
  ApiResponseSchema(QuestionnaireSchema);
export const AppraisalListResponseSchema = ApiResponseSchema(
  paginated(AppraisalTaskSchema),
);
export const ApproveTaskResponseSchema = ApiResponseSchema(ApproveTaskSchema);
export const BulkApproveResponseSchema = ApiResponseSchema(BulkApproveSchema);
export const RevertAppraisalResponseSchema = ApiResponseSchema(
  z.object({ karma_removed: z.number() }),
);
export const LeadReportResponseSchema = ApiResponseSchema(
  z.array(LeadReportRowSchema),
);
export const OverdueCountResponseSchema = ApiResponseSchema(OverdueCountSchema);
