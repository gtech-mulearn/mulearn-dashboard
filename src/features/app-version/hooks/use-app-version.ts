/**
 * Mobile App Version Query & Mutation Hooks
 *
 * 📍 src/features/app-version/hooks/use-app-version.ts
 */

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiResponseError } from "@/hooks/use-get-error";
import { getAppVersionSettings, saveAppVersionSettings } from "../api";
import type { AppVersionSettings } from "../schemas";
import { appVersionKeys } from "./query-keys";

export function useAppVersionSettings() {
  return useQuery({
    queryKey: appVersionKeys.settings(),
    queryFn: getAppVersionSettings,
    staleTime: 30 * 1000,
  });
}

export function useSaveAppVersionSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (settings: AppVersionSettings) =>
      saveAppVersionSettings(settings),
    onSuccess: (data) => {
      queryClient.setQueryData(appVersionKeys.settings(), data);
      toast.success("Mobile app versions saved.");
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, {
          fallback: "Couldn't save the mobile app versions.",
        }),
      );
    },
  });
}
