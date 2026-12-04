/**
 * Mobile App Version Types
 *
 * 📍 src/features/app-version/types/app-version.types.ts
 */

export type AppPlatform = "android" | "ios";

/** One platform's settings. Empty strings mean "not set". */
export interface AppPlatformVersion {
  min_version: string;
  latest_version: string;
  store_url: string;
}

/** GET response and POST body of /api/v1/dashboard/feature/app-version/. */
export interface AppVersionSettings {
  android: AppPlatformVersion;
  ios: AppPlatformVersion;
}
