/**
 * Mobile App Version Query Keys
 *
 * 📍 src/features/app-version/hooks/query-keys.ts
 */

export const appVersionKeys = {
  all: ["app-version"] as const,
  settings: () => [...appVersionKeys.all, "settings"] as const,
};
