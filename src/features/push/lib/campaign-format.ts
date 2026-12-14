/**
 * How a push campaign reads in the admin: status badges, audience and time.
 *
 * 📍 src/features/push/lib/campaign-format.ts
 */

import type { PushCampaign, PushCampaignStatus } from "../types";

export const CAMPAIGN_STATUS: Record<
  PushCampaignStatus,
  {
    label: string;
    variant: "default" | "secondary" | "outline" | "destructive" | "success";
  }
> = {
  draft: { label: "Draft", variant: "outline" },
  scheduled: { label: "Scheduled", variant: "secondary" },
  sending: { label: "Sending", variant: "default" },
  sent: { label: "Sent", variant: "success" },
  cancelled: { label: "Cancelled", variant: "outline" },
  failed: { label: "Failed", variant: "destructive" },
};

const AUDIENCE_NOUNS = {
  roles: "role",
  igs: "interest group",
  colleges: "college",
  muids: "person",
} as const;

export function campaignAudienceLabel(c: Pick<PushCampaign, "audience">) {
  const { type, ids } = c.audience;
  if (type === "all") return "Everyone";
  const noun = AUDIENCE_NOUNS[type];
  return `${ids.length} ${noun}${ids.length === 1 ? "" : "s"}`;
}

export function formatCampaignTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/** The time that matters most: sent, else scheduled, else created. */
export function campaignWhen(c: PushCampaign) {
  return formatCampaignTime(c.sent_at ?? c.scheduled_at ?? c.created_at);
}

export const canSendCampaign = (c: Pick<PushCampaign, "status">) =>
  c.status === "draft" || c.status === "scheduled";

export const canCancelCampaign = (c: Pick<PushCampaign, "status">) =>
  c.status === "draft" || c.status === "scheduled" || c.status === "sending";
