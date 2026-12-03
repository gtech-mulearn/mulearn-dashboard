/**
 * Push admin response schemas (backend `/api/v1/push/admin/`).
 *
 * 📍 src/features/push/schemas.ts
 *
 * Every admin call parses its envelope with one of the `*ApiResponseSchema`s
 * below, so a backend shape change shows up as a schema mismatch instead of
 * reaching the page unchecked. Response types are inferred from these.
 */

import { z } from "zod";
import { ApiResponseSchema } from "@/lib/schemas/api-response";

// ─── Config ─────────────────────────────────────────────────────────────────

export const PushGlobalConfigSchema = z.object({
  kill_switch: z.boolean(),
  daily_cap: z.number(),
  engagement_daily_cap: z.number(),
  max_per_minute: z.number(),
  default_quiet_start: z.number(),
  default_quiet_end: z.number(),
  default_timezone: z.string(),
  nudge_window_start: z.number(),
  nudge_window_end: z.number(),
  fatigue_lookback_days: z.number(),
  max_backoff_days: z.number(),
  chunk_size: z.number(),
});

export const PushVariantSchema = z.object({
  key: z.string(),
  title: z.string(),
  body: z.string(),
  body_no_tasks: z.string().nullable().optional(),
  voice: z.string().optional(),
});

/** One engagement rule. Fields beyond these vary per rule and are kept. */
export const PushRuleConfigSchema = z.looseObject({
  enabled: z.boolean(),
  weight: z.number(),
  urgent: z.boolean(),
  /** Only present when an admin saved custom copy before versions existed. */
  title: z.string().optional(),
  variants: z.array(PushVariantSchema).optional(),
});

export const PushConfigSchema = z.object({
  /** False when the server has no Firebase credentials: nothing is sent. */
  configured: z.boolean(),
  global: PushGlobalConfigSchema,
  rules: z.record(z.string(), PushRuleConfigSchema),
  /** Notification type → pushes on/off. */
  types: z.record(z.string(), z.boolean()),
});

// ─── Audience ───────────────────────────────────────────────────────────────

export const PushAudienceTypeSchema = z.enum([
  "all",
  "roles",
  "igs",
  "colleges",
  "muids",
]);

export const PushAudienceSchema = z.object({
  type: PushAudienceTypeSchema,
  ids: z.array(z.string()).default([]),
});

export const PushAudienceOptionSchema = z.object({
  id: z.string(),
  label: z.string(),
});

export const PushAudienceOptionsPageSchema = z.object({
  options: z.array(PushAudienceOptionSchema),
  pagination: z.object({
    pageIndex: z.number(),
    perPage: z.number(),
    hasNext: z.boolean(),
    nextCursor: z.string().nullable(),
  }),
});

// ─── Campaigns ──────────────────────────────────────────────────────────────

export const PushCampaignStatusSchema = z.enum([
  "draft",
  "scheduled",
  "sending",
  "sent",
  "cancelled",
  "failed",
]);

export const PushCampaignSchema = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  route: z.string().nullable(),
  audience: PushAudienceSchema,
  status: PushCampaignStatusSchema,
  scheduled_at: z.string().nullable(),
  respect_quiet_hours: z.boolean(),
  target_count: z.number(),
  sent_count: z.number(),
  skipped_count: z.number(),
  failed_count: z.number(),
  created_at: z.string(),
  sent_at: z.string().nullable(),
  created_by: z.string().nullable(),
});

export const PushCampaignListSchema = z.object({
  campaigns: z.array(PushCampaignSchema),
});

export const PushCampaignActionResultSchema = z.object({
  status: z.string(),
});

// ─── Stats ──────────────────────────────────────────────────────────────────

export const PushStatsRowSchema = z.object({
  source: z.enum(["activity", "engagement", "campaign", "test"]),
  kind: z.string(),
  status: z.string(),
  n: z.number(),
  opened: z.number(),
});

export const PushVariantStatSchema = z.object({
  variant: z.string(),
  sent: z.number(),
  opened: z.number(),
});

export const PushStatsSchema = z.object({
  days: z.number(),
  devices: z.object({ devices: z.number(), users: z.number() }),
  rows: z.array(PushStatsRowSchema),
  variants: z.array(PushVariantStatSchema).optional(),
});

// ─── Envelopes ──────────────────────────────────────────────────────────────

export const PushConfigApiResponseSchema = ApiResponseSchema(PushConfigSchema);
export const PushCampaignListApiResponseSchema = ApiResponseSchema(
  PushCampaignListSchema,
);
export const PushCampaignApiResponseSchema =
  ApiResponseSchema(PushCampaignSchema);
export const PushCampaignActionApiResponseSchema = ApiResponseSchema(
  PushCampaignActionResultSchema,
);
/** The test send returns the sender's result; nothing reads its fields. */
export const PushTestApiResponseSchema = ApiResponseSchema(z.unknown());
export const PushStatsApiResponseSchema = ApiResponseSchema(PushStatsSchema);
export const PushAudienceOptionsApiResponseSchema = ApiResponseSchema(
  PushAudienceOptionsPageSchema,
);

// ─── Types ──────────────────────────────────────────────────────────────────

export type PushGlobalConfig = z.infer<typeof PushGlobalConfigSchema>;
export type PushVariant = z.infer<typeof PushVariantSchema>;
export type PushRuleConfig = z.infer<typeof PushRuleConfigSchema>;
export type PushConfig = z.infer<typeof PushConfigSchema>;
export type PushAudienceType = z.infer<typeof PushAudienceTypeSchema>;
export type PushAudience = z.infer<typeof PushAudienceSchema>;
export type PushAudienceOption = z.infer<typeof PushAudienceOptionSchema>;
export type PushAudienceOptionsPage = z.infer<
  typeof PushAudienceOptionsPageSchema
>;
export type PushCampaignStatus = z.infer<typeof PushCampaignStatusSchema>;
export type PushCampaign = z.infer<typeof PushCampaignSchema>;
export type PushStatsRow = z.infer<typeof PushStatsRowSchema>;
export type PushVariantStat = z.infer<typeof PushVariantStatSchema>;
export type PushStats = z.infer<typeof PushStatsSchema>;
