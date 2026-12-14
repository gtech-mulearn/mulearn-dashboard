"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { notificationKeys } from "@/features/notification";
import { getApiResponseError } from "@/hooks/use-get-error";
import {
  createPushCampaign,
  getPushAudienceOptions,
  getPushCampaigns,
  getPushConfig,
  getPushStats,
  pushCampaignAction,
  sendTestPush,
  updatePushConfig,
} from "./api";
import type {
  PushAudienceType,
  PushCampaign,
  PushCampaignInput,
  PushConfigPatch,
} from "./types";

export const pushKeys = {
  all: ["push-admin"] as const,
  config: () => [...pushKeys.all, "config"] as const,
  campaigns: () => [...pushKeys.all, "campaigns"] as const,
  stats: (days: number) => [...pushKeys.all, "stats", days] as const,
  audienceOptions: (type: PushAudienceType, search: string) =>
    [...pushKeys.all, "audience-options", type, search] as const,
};

function errorText(error: unknown, fallback: string) {
  return getApiResponseError(error, { fallback });
}

export function usePushConfig() {
  return useQuery({ queryKey: pushKeys.config(), queryFn: getPushConfig });
}

export function useUpdatePushConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: PushConfigPatch) => updatePushConfig(patch),
    onSuccess: (config) => {
      qc.setQueryData(pushKeys.config(), config);
      qc.invalidateQueries({ queryKey: notificationKeys.activityLogAll() });
      toast.success("Push settings saved");
    },
    onError: (e) => toast.error(errorText(e, "Couldn't save push settings")),
  });
}

const SENDING_POLL_MS = 5_000;
const OVERDUE_POLL_MS = 30_000;
const MAX_SCHEDULED_WAIT_MS = 60 * 60 * 1000;

/**
 * How long the campaign list waits before it refreshes. A sending campaign
 * updates its counters as chunks finish, so the list polls. A scheduled one
 * changes when its send time arrives, so the list wakes then. Past that time
 * it stays scheduled until the scheduler picks it up (or quiet hours end).
 */
export function campaignRefetchInterval(
  campaigns: PushCampaign[] | undefined,
  now = Date.now(),
): number | false {
  if (!campaigns?.length) return false;
  if (campaigns.some((c) => c.status === "sending")) return SENDING_POLL_MS;
  const due = campaigns
    .filter((c) => c.status === "scheduled" && c.scheduled_at)
    .map((c) => Date.parse(c.scheduled_at ?? ""))
    .filter((t) => !Number.isNaN(t));
  if (due.length === 0) return false;
  const wait = Math.min(...due) - now;
  if (wait <= 0) return OVERDUE_POLL_MS;
  return Math.min(
    Math.max(wait + 1_000, SENDING_POLL_MS),
    MAX_SCHEDULED_WAIT_MS,
  );
}

export function usePushCampaigns() {
  return useQuery({
    queryKey: pushKeys.campaigns(),
    queryFn: getPushCampaigns,
    refetchInterval: (query) => campaignRefetchInterval(query.state.data),
  });
}

export function useCreatePushCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: PushCampaignInput) => createPushCampaign(input),
    onSuccess: (campaign) => {
      qc.invalidateQueries({ queryKey: pushKeys.campaigns() });
      qc.invalidateQueries({ queryKey: notificationKeys.activityLogAll() });
      toast.success(
        campaign.status === "scheduled" ? "Campaign scheduled" : "Draft saved",
      );
    },
    onError: (e) => toast.error(errorText(e, "Couldn't save the campaign")),
  });
}

export function usePushCampaignAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: "send" | "cancel" }) =>
      pushCampaignAction(id, action),
    onSuccess: (_, { action }) => {
      qc.invalidateQueries({ queryKey: pushKeys.campaigns() });
      qc.invalidateQueries({ queryKey: notificationKeys.activityLogAll() });
      toast.success(
        action === "send" ? "Sending started" : "Campaign cancelled",
      );
    },
    onError: (e) => toast.error(errorText(e, "That didn't work")),
  });
}

export function useSendTestPush() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: sendTestPush,
    // The backend logs failed attempts too, so refresh either way.
    onSettled: () => {
      qc.invalidateQueries({ queryKey: notificationKeys.activityLogAll() });
    },
    onSuccess: () => {
      toast.success("Test push sent to your devices");
    },
    onError: (e) => toast.error(errorText(e, "No test push was sent")),
  });
}

export function usePushStats(days = 14) {
  return useQuery({
    queryKey: pushKeys.stats(days),
    queryFn: () => getPushStats(days),
  });
}

export function usePushAudienceOptions(type: PushAudienceType, search = "") {
  const trimmed = search.trim();
  return useInfiniteQuery({
    queryKey: pushKeys.audienceOptions(type, trimmed),
    initialPageParam: { pageIndex: 1, after: undefined as string | undefined },
    queryFn: ({ pageParam }) =>
      type === "all"
        ? Promise.resolve({
            options: [],
            pagination: {
              pageIndex: 1,
              perPage: 25,
              hasNext: false,
              nextCursor: null,
            },
          })
        : getPushAudienceOptions(type, {
            search: trimmed,
            pageIndex: pageParam.pageIndex,
            perPage: 25,
            after: pageParam.after,
          }),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasNext
        ? {
            pageIndex: lastPage.pagination.pageIndex + 1,
            after: lastPage.pagination.nextCursor ?? undefined,
          }
        : undefined,
    enabled: type !== "all",
  });
}
