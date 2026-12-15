"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { isForbidden, queryRetry } from "@/api/query-retry";
import { getApiResponseError } from "@/hooks/use-get-error";
import {
  createAvailabilitySlots,
  fetchAvailabilityCalendar,
  fetchMentorPersonalAnalytics,
  getAvailabilitySlots,
  getMentorSessions,
} from "../api";
import type { WeeklySchedule } from "../types";
import { mentorKeys } from "./query-keys";

const no403Retry = queryRetry(2, isForbidden);

export function useMentorSessions(status = "SCHEDULED") {
  return useQuery({
    queryKey: mentorKeys.homeSessions(status),
    queryFn: () => getMentorSessions(status),
    staleTime: 2 * 60 * 1000,
    retry: no403Retry,
  });
}

export function useAvailabilitySlots() {
  return useQuery({
    queryKey: mentorKeys.availability(),
    queryFn: getAvailabilitySlots,
    staleTime: 5 * 60 * 1000,
    retry: no403Retry,
  });
}

// Availability calendar — reuses availability query key (same data source)
export function useAvailabilityCalendar() {
  return useQuery({
    queryKey: [...mentorKeys.availability(), "calendar"] as const,
    queryFn: fetchAvailabilityCalendar,
    staleTime: 5 * 60 * 1000,
    retry: no403Retry,
  });
}

// createAvailabilitySlots(schedule, igId?) — igId optional, no React Query ctx arg
export function useCreateAvailabilitySlots() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      schedule,
      igId,
    }: {
      schedule: WeeklySchedule;
      igId?: string;
    }) => createAvailabilitySlots(schedule, igId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: mentorKeys.availability(),
      });
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, {
          fallback: "Failed to create availability slots",
        }),
      );
    },
  });
}

// ─── Analytics ───────────────────────────────────────────────────────────────

export function useMentorPersonalAnalytics(enabled = true) {
  return useQuery({
    queryKey: mentorKeys.analytics(),
    queryFn: fetchMentorPersonalAnalytics,
    enabled,
  });
}
