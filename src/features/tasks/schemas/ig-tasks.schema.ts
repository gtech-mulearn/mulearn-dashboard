import { z } from "zod";
import { ApiResponseSchema } from "@/lib/schemas/api-response";
import {
  TASK_APPROVAL_STATUSES,
  type TaskApprovalStatus,
} from "./task-verification.schema";

// ============================================
// Shared Constants
// ============================================

export const IG_CLUSTERS = [
  "coder",
  "maker",
  "creative",
  "manager",
  "others",
] as const;
export type IgCluster = (typeof IG_CLUSTERS)[number];

export const IG_CLUSTER_LABELS: Record<IgCluster, string> = {
  coder: "Coder",
  maker: "Maker",
  creative: "Creative",
  manager: "Manager",
  others: "Others",
};

export const TASK_AUDIT_ACTION_TYPES = [
  "TASK_CREATE",
  "TASK_UPDATE",
  "TASK_RESUBMIT",
  "TASK_REVIEW",
  "TASK_DELETE",
] as const;
export type TaskAuditActionType = (typeof TASK_AUDIT_ACTION_TYPES)[number];

export const TASK_AUDIT_ACTION_LABELS: Record<TaskAuditActionType, string> = {
  TASK_CREATE: "Created",
  TASK_UPDATE: "Updated",
  TASK_RESUBMIT: "Resubmitted",
  TASK_REVIEW: "Reviewed",
  TASK_DELETE: "Deleted",
};

const PaginationSchema = z.object({
  count: z.coerce.number().default(0),
  totalPages: z.coerce.number().default(1),
  isNext: z.boolean().optional().default(false),
  isPrev: z.boolean().optional().default(false),
  nextPage: z.number().nullable().optional(),
});

// ============================================
// Endpoint 1: Assigned Lead Interest Groups
// GET /api/v1/dashboard/ig/?scope=lead
// ============================================

export const LeadIgItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  code: z.string(),
  category: z.string().nullable().optional(),
  status: z.string().nullable().optional(),
  created_by: z.string().nullable().optional(),
  created_at: z.string().nullable().optional(),
  updated_by: z.string().nullable().optional(),
  updated_at: z.string().nullable().optional(),
});

export type LeadIgItem = z.infer<typeof LeadIgItemSchema>;

export const LeadIgListResponseSchema = ApiResponseSchema(
  z.object({
    data: z.array(LeadIgItemSchema),
    pagination: PaginationSchema,
  }),
);

// ============================================
// Endpoints 2 & 4: IG Task List & Detail
// GET /api/v1/dashboard/ig/tasks/
// GET /api/v1/dashboard/ig/tasks/{task_id}/
// ============================================

export const IgTaskSkillSchema = z.object({
  id: z.string(),
  name: z.string(),
  code: z.string().nullable().optional(),
});

export type IgTaskSkill = z.infer<typeof IgTaskSkillSchema>;

export const IgTaskItemSchema = z.object({
  id: z.string(),
  hashtag: z.string(),
  discord_link: z.string().nullable().optional(),
  title: z.string(),
  description: z.string().nullable().optional(),
  karma: z.coerce.number().nullable().optional(),
  channel: z.string().nullable().optional(),
  type: z.string().nullable().optional(),
  active: z.boolean().default(false),
  variable_karma: z.boolean().default(false),
  usage_count: z.coerce.number().default(1),
  level: z.string().nullable().optional(),
  org: z.string().nullable().optional(),
  ig: z.string().nullable().optional(),
  ig_id: z.string().nullable().optional(),
  event: z.string().nullable().optional(),
  bonus_karma: z.coerce.number().nullable().optional(),
  bonus_time: z.string().nullable().optional(),
  approval_status: z.enum(TASK_APPROVAL_STATUSES).default("pending"),
  rejection_reason: z.string().nullable().optional(),
  reviewed_by: z.string().nullable().optional(),
  reviewed_at: z.string().nullable().optional(),
  requested_by: z.string().nullable().optional(),
  requested_at: z.string().nullable().optional(),
  skills: z.array(IgTaskSkillSchema).optional().default([]),
  created_by: z.string().nullable().optional(),
  created_at: z.string().nullable().optional(),
  updated_by: z.string().nullable().optional(),
  updated_at: z.string().nullable().optional(),
});

export type IgTaskItem = z.infer<typeof IgTaskItemSchema>;

export const IgTaskListResponseSchema = ApiResponseSchema(
  z.object({
    data: z.array(IgTaskItemSchema),
    pagination: PaginationSchema,
  }),
);

export const IgTaskDetailResponseSchema = ApiResponseSchema(IgTaskItemSchema);

// ============================================
// Endpoints 3 & 5: Create / Update IG Task
// POST /api/v1/dashboard/ig/tasks/
// PATCH / PUT /api/v1/dashboard/ig/tasks/{task_id}/
// ============================================

/**
 * Form schema for IG Leads.
 * Deliberately excludes Admin-locked fields (usage_count, variable_karma,
 * bonus_karma, bonus_time, active, approval_status, org, event).
 */
export const IgTaskFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(75, "Title cannot exceed 75 characters"),
  hashtag: z
    .string()
    .trim()
    .max(75, "Hashtag cannot exceed 75 characters")
    .refine((val) => val.replace(/^#/, "").trim().length > 0, {
      message: "Hashtag is required",
    }),
  ig: z.string().min(1, "Select an Interest Group"),
  type: z.string().min(1, "Select a task type"),
  karma: z.coerce
    .number()
    .int("Karma must be a whole number")
    .min(1, "Karma must be at least 1"),
  description: z.string().optional().default(""),
  level: z.string().nullable().optional(),
  channel: z.string().nullable().optional(),
  discord_link: z
    .string()
    .trim()
    .max(200, "Discord link cannot exceed 200 characters")
    .refine(
      (val) => {
        if (!val) return true;
        try {
          const parsed = new URL(val);
          return parsed.protocol === "http:" || parsed.protocol === "https:";
        } catch {
          return false;
        }
      },
      { message: "Enter a valid URL (including https://)" },
    )
    .nullable()
    .optional(),
  skill_ids: z.array(z.string()).default([]),
});

export type IgTaskFormInput = z.input<typeof IgTaskFormSchema>;
export type IgTaskFormValues = z.infer<typeof IgTaskFormSchema>;

export interface IgTaskWritePayload {
  title: string;
  hashtag: string;
  ig: string;
  type: string;
  karma: number;
  description?: string | null;
  level?: string | null;
  channel?: string | null;
  discord_link?: string | null;
  skill_ids?: string[];
}

export const IgTaskCreateResponseSchema = ApiResponseSchema(
  z
    .object({
      id: z.string(),
      hashtag: z.string(),
      title: z.string(),
      approval_status: z.enum(TASK_APPROVAL_STATUSES).default("pending"),
      active: z.boolean().default(false),
      ig_id: z.string().nullable().optional(),
      requested_by: z.string().nullable().optional(),
      requested_at: z.string().nullable().optional(),
      created_by: z.string().nullable().optional(),
      created_at: z.string().nullable().optional(),
      updated_by: z.string().nullable().optional(),
      updated_at: z.string().nullable().optional(),
    })
    .passthrough(),
);

export type IgTaskCreateResult = z.infer<
  typeof IgTaskCreateResponseSchema
>["response"];

// ============================================
// Endpoint 6: Soft-Delete IG Task
// DELETE /api/v1/dashboard/ig/tasks/{task_id}/
// ============================================

export const IgTaskDeleteResponseSchema = ApiResponseSchema(
  z
    .object({
      task_id: z.string(),
      deleted_by: z.string().nullable().optional(),
      deleted_at: z.string().nullable().optional(),
    })
    .passthrough(),
);

export type IgTaskDeleteResult = z.infer<
  typeof IgTaskDeleteResponseSchema
>["response"];

// ============================================
// Endpoint 9: Task Audit History
// GET /api/v1/dashboard/ig/tasks/{task_id}/history/
// ============================================

export const TaskHistoryItemSchema = z.object({
  id: z.string(),
  action_type: z.enum(TASK_AUDIT_ACTION_TYPES).or(z.string()),
  actor: z
    .object({
      id: z.string(),
      full_name: z.string(),
    })
    .nullable()
    .optional(),
  old_data: z.record(z.string(), z.unknown()).nullable().optional(),
  new_data: z.record(z.string(), z.unknown()).nullable().optional(),
  remarks: z.string().nullable().optional(),
  created_at: z.string(),
});

export type TaskHistoryItem = z.infer<typeof TaskHistoryItemSchema>;

export const TaskHistoryListResponseSchema = ApiResponseSchema(
  z.object({
    data: z.array(TaskHistoryItemSchema),
    pagination: PaginationSchema,
  }),
);

// ============================================
// Params Types
// ============================================

export interface LeadIgListParams {
  search?: string;
  sortBy?: string;
  pageIndex?: number;
  perPage?: number;
}

export interface IgTaskListParams {
  approval_status?: TaskApprovalStatus;
  ig_id?: string;
  cluster?: IgCluster;
  level_id?: string;
  type_id?: string;
  channel_id?: string;
  active?: boolean;
  created_by?: string;
  pageIndex?: number;
  perPage?: number;
  search?: string;
  sortBy?: string;
}

export interface TaskHistoryParams {
  action_type?: TaskAuditActionType;
  actor_id?: string;
  date_from?: string;
  date_to?: string;
  pageIndex?: number;
  perPage?: number;
  sortBy?: string;
}

export interface IgTaskReferenceData {
  igs: LeadIgItem[];
  channels: { id: string; name?: string; title?: string }[];
  levels: { id: string; name?: string; title?: string }[];
  types: { id: string; name?: string; title?: string }[];
  skills: { id: string; name?: string; title?: string }[];
}

/** Normalize form values into the strict IG-lead API payload (never includes admin-locked fields). */
export function toIgTaskPayload(values: IgTaskFormValues): IgTaskWritePayload {
  const cleanHashtag = values.hashtag.trim();
  const normalizedHashtag = cleanHashtag.startsWith("#")
    ? cleanHashtag
    : `#${cleanHashtag}`;

  return {
    title: values.title.trim(),
    hashtag: normalizedHashtag,
    ig: values.ig,
    type: values.type,
    karma: values.karma,
    description: values.description?.trim() ? values.description.trim() : null,
    level: values.level?.trim() ? values.level : null,
    channel: values.channel?.trim() ? values.channel : null,
    discord_link: values.discord_link?.trim()
      ? values.discord_link.trim()
      : null,
    skill_ids: values.skill_ids ?? [],
  };
}
