import { apiClient } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import {
  PushAudienceOptionsApiResponseSchema,
  PushCampaignActionApiResponseSchema,
  PushCampaignApiResponseSchema,
  PushCampaignListApiResponseSchema,
  PushConfigApiResponseSchema,
  PushStatsApiResponseSchema,
  PushTestApiResponseSchema,
} from "./schemas";
import type {
  PushAudienceOptionsPage,
  PushAudienceType,
  PushCampaign,
  PushCampaignInput,
  PushConfig,
  PushConfigPatch,
  PushStats,
} from "./types";

export async function getPushConfig(): Promise<PushConfig> {
  const res = await apiClient.get(
    endpoints.push.adminConfig,
    PushConfigApiResponseSchema,
  );
  return res.response;
}

export async function updatePushConfig(
  patch: PushConfigPatch,
): Promise<PushConfig> {
  const res = await apiClient.patch(
    endpoints.push.adminConfig,
    patch,
    PushConfigApiResponseSchema,
  );
  return res.response;
}

export async function getPushCampaigns(): Promise<PushCampaign[]> {
  const res = await apiClient.get(
    endpoints.push.adminCampaigns,
    PushCampaignListApiResponseSchema,
  );
  return res.response.campaigns;
}

export async function createPushCampaign(
  input: PushCampaignInput,
): Promise<PushCampaign> {
  const res = await apiClient.post(
    endpoints.push.adminCampaigns,
    input,
    PushCampaignApiResponseSchema,
  );
  return res.response;
}

export async function pushCampaignAction(
  id: string,
  action: "send" | "cancel",
): Promise<{ status: string }> {
  const res = await apiClient.post(
    endpoints.push.adminCampaignAction(id, action),
    {},
    PushCampaignActionApiResponseSchema,
  );
  return res.response;
}

export async function sendTestPush(input: {
  title: string;
  body: string;
  route?: string;
}): Promise<unknown> {
  const res = await apiClient.post(
    endpoints.push.adminTest,
    input,
    PushTestApiResponseSchema,
  );
  return res.response;
}

export async function getPushStats(days = 14): Promise<PushStats> {
  const res = await apiClient.get(
    `${endpoints.push.adminStats}?days=${days}`,
    PushStatsApiResponseSchema,
  );
  return res.response;
}

export async function getPushAudienceOptions(
  type: Exclude<PushAudienceType, "all">,
  opts: {
    search?: string;
    pageIndex?: number;
    perPage?: number;
    after?: string;
  } = {},
): Promise<PushAudienceOptionsPage> {
  const params = new URLSearchParams({
    type,
    pageIndex: String(opts.pageIndex ?? 1),
    perPage: String(opts.perPage ?? 25),
  });
  const trimmed = opts.search?.trim();
  if (trimmed) params.set("search", trimmed);
  if (opts.after) params.set("after", opts.after);
  const res = await apiClient.get(
    `${endpoints.push.adminAudienceOptions}?${params.toString()}`,
    PushAudienceOptionsApiResponseSchema,
  );
  return res.response;
}
