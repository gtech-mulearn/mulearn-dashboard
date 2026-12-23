import { z } from "zod";
import { ApiResponseSchema } from "@/lib/schemas/api-response";

export const TASK_APPROVAL_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "changes_requested",
] as const;
export type TaskApprovalStatus = (typeof TASK_APPROVAL_STATUSES)[number];

export const TASK_VERIFICATION_SOURCES = [
  "ig_lead",
  "mentor",
  "company",
  "admin",
] as const;
export type TaskVerificationSource = (typeof TASK_VERIFICATION_SOURCES)[number];

export const TASK_VERIFICATION_SOURCE_LABELS: Record<
  TaskVerificationSource,
  string
> = {
  ig_lead: "IG Lead",
  mentor: "Mentor",
  company: "Company",
  admin: "Admin",
};

export const TaskVerificationItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  hashtag: z.string(),
  description: z.string().nullable().optional(),
  karma: z.coerce.number().default(0),
  approval_status: z.enum(TASK_APPROVAL_STATUSES).default("pending"),
  rejection_reason: z.string().nullable().optional(),
  source: z.string().nullable().optional(),
  submission_source: z.string().nullable().optional(),
  ig: z
    .object({
      id: z.string(),
      name: z.string(),
      code: z.string().nullable().optional(),
      category: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  type: z
    .object({
      id: z.string(),
      title: z.string(),
    })
    .nullable()
    .optional(),
  company_name: z.string().nullable().optional(),
  requested_by: z
    .object({
      id: z.string(),
      full_name: z.string(),
    })
    .nullable()
    .optional(),
  requested_at: z.string().nullable().optional(),
  reviewed_by: z.string().nullable().optional(),
  reviewed_at: z.string().nullable().optional(),
  created_by: z.string().nullable().optional(),
  created_at: z.string().nullable().optional(),
  updated_by: z.string().nullable().optional(),
  updated_at: z.string().nullable().optional(),
});

export type TaskVerificationItem = z.infer<typeof TaskVerificationItemSchema>;

export const TaskVerificationListResponseSchema = ApiResponseSchema(
  z.object({
    tasks: z.array(TaskVerificationItemSchema),
    pagination: z.object({
      count: z.number().optional(),
      totalPages: z.coerce.number().default(1),
      isNext: z.boolean().optional(),
      isPrev: z.boolean().optional(),
      nextPage: z.number().nullable().optional(),
    }),
  }),
);

export const TASK_REVIEW_ACTIONS = [
  "approve",
  "reject",
  "request_changes",
] as const;
export type TaskReviewAction = (typeof TASK_REVIEW_ACTIONS)[number];

/** Rejecting or requesting changes needs a reason (backend 400 otherwise). */
export const ReviewActionSchema = z
  .object({
    action: z.enum(TASK_REVIEW_ACTIONS),
    reason: z.string().optional(),
    // Admin-only optional overrides on approve (never sent by non-Admins).
    usage_count: z.coerce
      .number()
      .int("Usage count must be a whole number")
      .min(1, "Usage count must be at least 1")
      .optional(),
    variable_karma: z.boolean().optional(),
    bonus_karma: z.coerce
      .number()
      .int("Bonus karma must be a whole number")
      .min(0, "Bonus karma cannot be negative")
      .nullable()
      .optional(),
    bonus_time: z.string().nullable().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.action !== "approve" && !value.reason?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["reason"],
        message:
          value.action === "reject"
            ? "A rejection reason is required."
            : "A reason describing the requested changes is required.",
      });
    }
  });

export type ReviewActionValues = z.infer<typeof ReviewActionSchema>;
