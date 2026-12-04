/**
 * Mobile App Version Zod Schemas
 *
 * 📍 src/features/app-version/schemas/app-version.schema.ts
 *
 * Mirrors the backend's checks so mistakes show before saving:
 * versions are MAJOR.MINOR.PATCH or empty, minimum ≤ latest, and the
 * store link is an http(s) URL of at most 100 characters (or empty).
 */

import { z } from "zod";

export const APP_VERSION_PATTERN = /^\d+\.\d+\.\d+$/;
export const STORE_URL_MAX_LENGTH = 100;

/** Compares two MAJOR.MINOR.PATCH versions part by part, as numbers. */
export function compareAppVersions(a: string, b: string): number {
  const left = a.split(".").map(Number);
  const right = b.split(".").map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (left[i] !== right[i]) return left[i] - right[i];
  }
  return 0;
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

const versionSchema = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || APP_VERSION_PATTERN.test(value),
    "Use MAJOR.MINOR.PATCH, like 1.4.0.",
  );

const storeUrlSchema = z
  .string()
  .trim()
  .max(
    STORE_URL_MAX_LENGTH,
    `Keep the link to ${STORE_URL_MAX_LENGTH} characters or fewer.`,
  )
  .refine(
    (value) => value === "" || isHttpUrl(value),
    "Use a full link starting with https://.",
  );

export const appPlatformVersionSchema = z
  .object({
    min_version: versionSchema,
    latest_version: versionSchema,
    store_url: storeUrlSchema,
  })
  .superRefine(({ min_version, latest_version }, ctx) => {
    if (
      APP_VERSION_PATTERN.test(min_version) &&
      APP_VERSION_PATTERN.test(latest_version) &&
      compareAppVersions(min_version, latest_version) > 0
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["min_version"],
        message: "Minimum can't be above the latest version.",
      });
    }
  });

export const appVersionSettingsSchema = z.object({
  android: appPlatformVersionSchema,
  ios: appPlatformVersionSchema,
});

export type AppVersionSettingsFormValues = z.infer<
  typeof appVersionSettingsSchema
>;
