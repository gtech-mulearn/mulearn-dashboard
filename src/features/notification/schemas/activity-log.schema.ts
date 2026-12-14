import { z } from "zod";
import { ApiResponseSchema } from "@/lib/schemas/api-response";

export const ActivityLogCampaignSchema = z.object({
  status: z.string(),
  target_count: z.number(),
  sent_count: z.number(),
  skipped_count: z.number(),
  failed_count: z.number(),
});

export const ActivityLogEntrySchema = z.object({
  id: z.string(),
  action: z.string(),
  label: z.string(),
  actor: z.object({ full_name: z.string(), muid: z.string() }),
  roles: z.array(z.string()),
  title: z.string().nullable(),
  audience_size: z.number().nullable(),
  audience_label: z.string().nullable(),
  created_at: z.string(),
  entity_name: z.string().nullable().optional(),
  entity_id: z.string().nullable().optional(),
  /** Live counts for push_campaign rows, null otherwise. */
  campaign: ActivityLogCampaignSchema.nullable().optional(),
  old_data: z.record(z.string(), z.unknown()).nullable(),
  new_data: z.record(z.string(), z.unknown()).nullable(),
});

export const ActivityLogPageSchema = z.object({
  data: z.array(ActivityLogEntrySchema),
  pagination: z.object({
    count: z.number(),
    totalPages: z.number(),
    isNext: z.boolean(),
    isPrev: z.boolean(),
  }),
});

export const ActivityLogApiResponseSchema = ApiResponseSchema(
  ActivityLogPageSchema,
);

export type ActivityLogCampaign = z.infer<typeof ActivityLogCampaignSchema>;
export type ActivityLogEntry = z.infer<typeof ActivityLogEntrySchema>;
export type ActivityLogPage = z.infer<typeof ActivityLogPageSchema>;

export type ActivityLogQuery = {
  pageIndex: number;
  perPage: number;
  action?: string;
  actor?: string;
  from?: string;
  to?: string;
};

/** The action types the backend logs, in filter order. */
export const ACTIVITY_ACTIONS = [
  { value: "NOTIF_BROADCAST_CREATE", label: "Created announcement" },
  { value: "NOTIF_BROADCAST_SEND", label: "Sent announcement to everyone" },
  { value: "NOTIF_BROADCAST_UPDATE", label: "Edited announcement" },
  { value: "NOTIF_BROADCAST_DELETE", label: "Deleted announcement" },
  { value: "NOTIF_BROADCAST_DEL_ALL", label: "Deleted all announcements" },
  { value: "PUSH_CAMPAIGN_CREATE", label: "Created push campaign" },
  { value: "PUSH_CAMPAIGN_SEND", label: "Sent push campaign" },
  { value: "PUSH_CAMPAIGN_CANCEL", label: "Cancelled push campaign" },
  { value: "PUSH_TEST_SEND", label: "Sent test push" },
  { value: "PUSH_CONFIG_UPDATE", label: "Changed push settings" },
] as const;
