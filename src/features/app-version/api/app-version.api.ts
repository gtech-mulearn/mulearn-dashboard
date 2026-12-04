/**
 * Mobile App Version API Functions
 *
 * 📍 src/features/app-version/api/app-version.api.ts
 */

import { apiClient } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import type { AppPlatformVersion, AppVersionSettings } from "../types";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

function asText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function toPlatformVersion(value: unknown): AppPlatformVersion {
  const raw = asRecord(value);
  return {
    min_version: asText(raw.min_version),
    latest_version: asText(raw.latest_version),
    store_url: asText(raw.store_url),
  };
}

/** Unset platforms and fields (missing or null) become empty strings. */
export function toAppVersionSettings(value: unknown): AppVersionSettings {
  const raw = asRecord(value);
  return {
    android: toPlatformVersion(raw.android),
    ios: toPlatformVersion(raw.ios),
  };
}

export const getAppVersionSettings = async (): Promise<AppVersionSettings> => {
  const res = await apiClient.get<unknown>(endpoints.admin.features.appVersion);
  return toAppVersionSettings(res);
};

export const saveAppVersionSettings = async (
  settings: AppVersionSettings,
): Promise<AppVersionSettings> => {
  const res = await apiClient.post<unknown>(
    endpoints.admin.features.appVersion,
    settings,
  );
  // Prefer what the backend stored; fall back to what was sent.
  const raw = asRecord(res);
  return "android" in raw || "ios" in raw
    ? toAppVersionSettings(raw)
    : settings;
};
