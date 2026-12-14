/**
 * Mobile App Version API Functions
 *
 * 📍 src/features/app-version/api/app-version.api.ts
 */

import { apiClient } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import {
  type AppVersionSettings,
  type AppVersionSettingsResponse,
  appVersionSettingsApiResponseSchema,
  saveAppVersionSettingsApiResponseSchema,
} from "../schemas";

const unset = () => ({ min_version: "", latest_version: "", store_url: "" });

function withFallback(
  response: AppVersionSettingsResponse | null | undefined,
  fallback: AppVersionSettings,
): AppVersionSettings {
  return {
    android: response?.android ?? fallback.android,
    ios: response?.ios ?? fallback.ios,
  };
}

export const getAppVersionSettings = async (): Promise<AppVersionSettings> => {
  const res = await apiClient.get(
    endpoints.admin.features.appVersion,
    appVersionSettingsApiResponseSchema,
  );
  return withFallback(res.response, { android: unset(), ios: unset() });
};

export const saveAppVersionSettings = async (
  settings: AppVersionSettings,
): Promise<AppVersionSettings> => {
  const res = await apiClient.post(
    endpoints.admin.features.appVersion,
    settings,
    saveAppVersionSettingsApiResponseSchema,
  );
  // Prefer what the backend stored; fall back to what was sent.
  return withFallback(res.response, settings);
};
