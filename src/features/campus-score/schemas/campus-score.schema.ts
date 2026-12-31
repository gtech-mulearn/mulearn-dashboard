import { z } from "zod";
import { ApiResponseSchema } from "@/lib/schemas/api-response";

// ─── Enums (must match the backend's db/campus_submission.py) ────────────────

export const SUBMISSION_TYPES = ["LC", "MUMENT", "IP", "CVP"] as const;
export const SUBMISSION_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "CHANGES_REQUESTED",
  "REJECTED",
  "RESUBMITTED",
  "APPROVED",
  "REVOKED",
] as const;
export const CVP_TASK_STATUSES = ["DRAFT", "ACTIVE", "CLOSED"] as const;
export const LOG_ENTITIES = ["campus_submission", "campus_cvp_task"] as const;
export const LOG_ACTIONS = [
  "CAMPUS_SUB_SUBMIT",
  "CAMPUS_SUB_REVIEW",
  "CAMPUS_POINTS_REVERSE",
  "CVP_TASK_MANAGE",
] as const;

export const SubmissionTypeSchema = z.enum(SUBMISSION_TYPES);
export const SubmissionStatusSchema = z.enum(SUBMISSION_STATUSES);
export const CvpTaskStatusSchema = z.enum(CVP_TASK_STATUSES);

export type SubmissionType = z.infer<typeof SubmissionTypeSchema>;
export type SubmissionStatus = z.infer<typeof SubmissionStatusSchema>;
export type CvpTaskStatus = z.infer<typeof CvpTaskStatusSchema>;
export type ReviewAction = "approve" | "request-changes" | "reject" | "revoke";

// ─── Shared pieces ───────────────────────────────────────────────────────────

const UserBriefSchema = z.object({
  id: z.string(),
  muid: z.string(),
  full_name: z.string(),
});

const CampusBriefSchema = z.object({
  id: z.string(),
  title: z.string(),
  code: z.string().nullable(),
});

const IgBriefSchema = z.object({ id: z.string(), name: z.string() });

const PaginationSchema = z.object({
  count: z.number(),
  totalPages: z.number(),
  isNext: z.boolean(),
  isPrev: z.boolean(),
  nextPage: z.number().nullable(),
});

const pageOf = <T extends z.ZodTypeAny>(row: T) =>
  ApiResponseSchema(
    z.object({ data: z.array(row), pagination: PaginationSchema }),
  );

// ─── Submission ──────────────────────────────────────────────────────────────

/** Every type's keys together; a response only holds the ones for its type. */
export const SubmissionDetailsSchema = z.object({
  // LC
  program_type: z.string().nullish(),
  circle_meeting_id: z.string().nullish(),
  event_id: z.string().nullish(),
  topic: z.string().nullish(),
  mode: z.string().nullish(),
  batch_department: z.string().nullish(),
  participant_count: z.number().nullish(),
  proof_types: z.array(z.string()).nullish(),
  ig: IgBriefSchema.nullish(),
  // LC and IP
  ig_id: z.string().nullish(),
  // LC and MUMENT
  start_date: z.string().nullish(),
  end_date: z.string().nullish(),
  // MUMENT
  theme: z.string().nullish(),
  project_count: z.number().nullish(),
  college_recognition: z.string().nullish(),
  ig_ids: z.array(z.string()).nullish(),
  igs: z.array(IgBriefSchema).nullish(),
  // IP
  problem_statement: z.string().nullish(),
  project_type: z.string().nullish(),
  work_summary: z.string().nullish(),
  beneficiaries: z.string().nullish(),
  beneficiary_count: z.number().nullish(),
  reach: z.string().nullish(),
  // CVP
  cvp_task_id: z.string().nullish(),
});

const SubmissionMemberSchema = UserBriefSchema.extend({
  user_type: z.string(),
  contribution_type: z.string().nullish(),
});

const LinkedRecordSchema = z.object({
  type: z.enum(["CIRCLE_MEETING", "EVENT", "IMPACT_PROJECT", "CVP_TASK"]),
  id: z.string(),
  title: z.string(),
  meet_time: z.string().nullish(),
  circle: z.object({ id: z.string(), title: z.string() }).nullish(),
  status: z.string().nullish(),
  start_datetime: z.string().nullish(),
  end_datetime: z.string().nullish(),
  start_date: z.string().nullish(),
  end_date: z.string().nullish(),
});

const SubmissionBaseSchema = z.object({
  id: z.string(),
  submission_type: SubmissionTypeSchema,
  title: z.string(),
  description: z.string().nullable(),
  status: SubmissionStatusSchema,
  drive_url: z.string().nullable(),
  details: SubmissionDetailsSchema,
  members: z.array(SubmissionMemberSchema),
  linked_record: LinkedRecordSchema.nullable(),
  points: z.number().nullable(),
  latest_review: z.object({
    note: z.string().nullable(),
    reviewed_at: z.string().nullable(),
    reviewed_by: UserBriefSchema.nullable(),
  }),
  created_by: UserBriefSchema.nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const SubmissionSchema = SubmissionBaseSchema.extend({
  allowed_actions: z.object({
    edit: z.boolean(),
    delete: z.boolean(),
    submit: z.boolean(),
  }),
});

export const TimelineEntrySchema = z.object({
  action: z.string(),
  status: z.string().nullable(),
  previous_status: z.string().nullable(),
  note: z.string().nullable(),
  created_by: UserBriefSchema.nullable(),
  created_at: z.string(),
});

export const SubmissionListItemSchema = z.object({
  id: z.string(),
  submission_type: SubmissionTypeSchema,
  title: z.string(),
  status: SubmissionStatusSchema,
  review_note: z.string().nullable(),
  points: z.number().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const SubmissionListResponseSchema = pageOf(SubmissionListItemSchema);
export const SubmissionResponseSchema = ApiResponseSchema(SubmissionSchema);
export const SubmissionCreatedResponseSchema = ApiResponseSchema(
  z.object({
    id: z.string(),
    status: SubmissionStatusSchema,
    submission_type: SubmissionTypeSchema,
    title: z.string(),
  }),
);
export const SubmissionStatusResponseSchema = ApiResponseSchema(
  z.object({ id: z.string(), status: SubmissionStatusSchema }),
);
export const TimelineResponseSchema = ApiResponseSchema(
  z.object({ data: z.array(TimelineEntrySchema) }),
);

// ─── Records a submission can link to ────────────────────────────────────────

const PrefillSchema = z.object({
  description: z.string().nullable(),
  details: SubmissionDetailsSchema,
});

export const LinkableMeetingSchema = z.object({
  id: z.string(),
  title: z.string(),
  meet_time: z.string(),
  circle: z.object({ id: z.string(), title: z.string() }),
  prefill: PrefillSchema,
});

export const LinkableEventSchema = z.object({
  id: z.string(),
  title: z.string(),
  event_type: z.string().nullable(),
  status: z.string(),
  start_datetime: z.string().nullable(),
  end_datetime: z.string().nullable(),
  prefill: PrefillSchema,
});

export const OpenCvpTaskSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  deliverables: z.string(),
  start_date: z.string(),
  end_date: z.string(),
});

export const LinkableMeetingsResponseSchema = pageOf(LinkableMeetingSchema);
export const LinkableEventsResponseSchema = pageOf(LinkableEventSchema);
export const OpenCvpTasksResponseSchema = ApiResponseSchema(
  z.object({ data: z.array(OpenCvpTaskSchema) }),
);

// ─── Review ──────────────────────────────────────────────────────────────────

export const ReviewListItemSchema = z.object({
  id: z.string(),
  submission_type: SubmissionTypeSchema,
  title: z.string(),
  status: SubmissionStatusSchema,
  is_resubmission: z.boolean(),
  campus: CampusBriefSchema,
  created_by: UserBriefSchema.nullable(),
  submitted_at: z.string().nullable(),
  updated_at: z.string(),
  can_review: z.boolean(),
});

export const ReviewSubmissionSchema = SubmissionBaseSchema.extend({
  allowed_actions: z.object({
    approve: z.boolean(),
    request_changes: z.boolean(),
    reject: z.boolean(),
    revoke: z.boolean(),
  }),
  can_review: z.boolean(),
  campus: CampusBriefSchema,
  timeline: z.array(TimelineEntrySchema),
  duplicate_warnings: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      status: SubmissionStatusSchema,
      reason: z.string(),
    }),
  ),
});

export const ReviewListResponseSchema = pageOf(ReviewListItemSchema);
export const ReviewResponseSchema = ApiResponseSchema(ReviewSubmissionSchema);

// ─── CVP tasks ───────────────────────────────────────────────────────────────

export const CvpTaskSchema = OpenCvpTaskSchema.extend({
  status: CvpTaskStatusSchema,
  created_at: z.string(),
  updated_at: z.string(),
});

export const CvpTaskListItemSchema = CvpTaskSchema.extend({
  submission_count: z.number(),
  approved_campus_count: z.number(),
});

export const CvpTaskDetailSchema = CvpTaskListItemSchema.extend({
  campuses: z.array(
    z.object({
      campus: CampusBriefSchema,
      submission_id: z.string(),
      status: SubmissionStatusSchema,
      updated_at: z.string(),
    }),
  ),
});

export const CvpTaskListResponseSchema = pageOf(CvpTaskListItemSchema);
export const CvpTaskDetailResponseSchema =
  ApiResponseSchema(CvpTaskDetailSchema);
export const CvpTaskResponseSchema = ApiResponseSchema(CvpTaskSchema);

// ─── Activity log ────────────────────────────────────────────────────────────

export const CampusScoreLogSchema = z.object({
  id: z.string(),
  action_type: z.string(),
  entity_name: z.string(),
  entity_id: z.string(),
  old_data: z.record(z.string(), z.unknown()).nullable(),
  new_data: z.record(z.string(), z.unknown()).nullable(),
  remarks: z.string().nullable(),
  actor: UserBriefSchema.nullable(),
  created_at: z.string(),
});

export const CampusScoreLogListResponseSchema = pageOf(CampusScoreLogSchema);

// ─── Types ───────────────────────────────────────────────────────────────────

export type SubmissionDetails = z.infer<typeof SubmissionDetailsSchema>;
export type SubmissionMember = z.infer<typeof SubmissionMemberSchema>;
export type LinkedRecord = z.infer<typeof LinkedRecordSchema>;
export type Submission = z.infer<typeof SubmissionSchema>;
export type SubmissionListItem = z.infer<typeof SubmissionListItemSchema>;
export type TimelineEntry = z.infer<typeof TimelineEntrySchema>;
export type LinkableMeeting = z.infer<typeof LinkableMeetingSchema>;
export type LinkableEvent = z.infer<typeof LinkableEventSchema>;
export type OpenCvpTask = z.infer<typeof OpenCvpTaskSchema>;
export type ReviewListItem = z.infer<typeof ReviewListItemSchema>;
export type ReviewSubmission = z.infer<typeof ReviewSubmissionSchema>;
export type CvpTask = z.infer<typeof CvpTaskSchema>;
export type CvpTaskListItem = z.infer<typeof CvpTaskListItemSchema>;
export type CvpTaskDetail = z.infer<typeof CvpTaskDetailSchema>;
export type CampusScoreLog = z.infer<typeof CampusScoreLogSchema>;
