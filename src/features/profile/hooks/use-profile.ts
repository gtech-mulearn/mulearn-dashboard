/**
 * Profile Hooks
 *
 * 📍 src/features/profile/hooks/use-profile.ts
 *
 * TanStack Query hooks for profile data with caching.
 * Profile data rarely changes, so we use a longer stale time.
 */

import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiResponseError } from "@/hooks/use-get-error";
import { authStore } from "@/lib/auth";
import {
  editCollege,
  getBadges,
  getCommunities,
  getConnectedDIDs,
  getCountries,
  getDistricts,
  getEditableUserProfile,
  getInterestGroupsList,
  getOrganizationsAndDepartments,
  getPublicSocials,
  getPublicUserLevels,
  getPublicUserLog,
  getPublicUserProfile,
  getSocials,
  getStates,
  getUserAchievements,
  getUserLevels,
  getUserLog,
  getUserPreferences,
  getUserProfile,
} from "../api";
import { profileKeys } from "./query-keys";

// Cache for 5 minutes since profile data rarely changes
const PROFILE_STALE_TIME = 5 * 60 * 1000;

// ============================================
// User Profile Hooks
// ============================================

/**
 * Fetch current user's full profile.
 * Data is cached and deduplicated across components.
 *
 * This is the single canonical hook for the current user's profile. Both the
 * `profile` and `auth` feature barrels expose it under the same query key
 * (`profileKeys.profile()`), so every caller shares one cache entry / one
 * network request, and profile mutations invalidate all of them.
 *
 * @param options.enabled - When false, the query is skipped entirely (no
 *   network request). Defaults to true. The query is additionally gated on an
 *   authenticated session.
 */
export function useUserProfile(options?: { enabled?: boolean }) {
  const hasToken =
    typeof window !== "undefined" ? authStore.isAuthenticated() : false;
  return useQuery({
    queryKey: profileKeys.profile(),
    queryFn: getUserProfile,
    staleTime: PROFILE_STALE_TIME,
    enabled: hasToken && (options?.enabled ?? true),
  });
}

/** Fetch editable profile payload used by edit modal prefill */
export function useEditableProfile(enabled = true) {
  return useQuery({
    queryKey: profileKeys.editableProfile(),
    queryFn: getEditableUserProfile,
    staleTime: 0,
    enabled,
    refetchOnMount: "always",
  });
}

/**
 * Fetch public user profile by muid.
 * Each muid has its own cache entry.
 */
export function usePublicProfile(muid: string) {
  return useQuery({
    queryKey: profileKeys.publicProfile(muid),
    queryFn: () => getPublicUserProfile(muid),
    staleTime: PROFILE_STALE_TIME,
    enabled: !!muid,
  });
}

// ============================================
// Activity Log Hooks
// ============================================

/** Fetch current user's activity log */
export function useUserLog() {
  return useQuery({
    queryKey: profileKeys.log(),
    queryFn: getUserLog,
    staleTime: PROFILE_STALE_TIME,
  });
}

/** Fetch public user's activity log */
export function usePublicUserLog(muid: string) {
  return useQuery({
    queryKey: profileKeys.publicLog(muid),
    queryFn: () => getPublicUserLog(muid),
    staleTime: PROFILE_STALE_TIME,
    enabled: !!muid,
  });
}

// ============================================
// User Levels Hooks
// ============================================

/** Fetch current user's level progress */
export function useUserLevels() {
  return useQuery({
    queryKey: profileKeys.levels(),
    queryFn: getUserLevels,
    staleTime: PROFILE_STALE_TIME,
  });
}

/** Fetch public user's level progress */
export function usePublicUserLevels(muid: string) {
  return useQuery({
    queryKey: profileKeys.publicLevels(muid),
    queryFn: () => getPublicUserLevels(muid),
    staleTime: PROFILE_STALE_TIME,
    enabled: !!muid,
  });
}

// ============================================
// Socials Hook
// ============================================

/** Fetch the current user's social links. */
export function useSocials(enabled = true) {
  return useQuery({
    queryKey: profileKeys.socials(),
    queryFn: getSocials,
    staleTime: PROFILE_STALE_TIME,
    enabled,
  });
}

/** Fetch another user's public social links by muid. */
export function usePublicSocials(muid: string, enabled = true) {
  return useQuery({
    queryKey: profileKeys.publicSocials(muid),
    queryFn: () => getPublicSocials(muid),
    staleTime: PROFILE_STALE_TIME,
    enabled: enabled && !!muid,
  });
}

// ============================================
// Preferences Hook
// ============================================

/** Fetch user preferences */
export function useUserPreferences() {
  return useQuery({
    queryKey: profileKeys.preferences(),
    queryFn: getUserPreferences,
    staleTime: PROFILE_STALE_TIME,
  });
}

// ============================================
// Interest Groups Hook
// ============================================

/** Fetch list of all interest groups */
export function useInterestGroupsList() {
  return useQuery({
    queryKey: profileKeys.interestGroups(),
    queryFn: getInterestGroupsList,
    staleTime: 10 * 60 * 1000, // 10 minutes - rarely changes
  });
}

/** Fetch available communities */
export function useCommunities() {
  return useQuery({
    queryKey: profileKeys.communities(),
    queryFn: getCommunities,
    staleTime: 10 * 60 * 1000,
  });
}

/** Fetch available countries */
export function useCountries() {
  return useQuery({
    queryKey: profileKeys.countries(),
    queryFn: getCountries,
    staleTime: 10 * 60 * 1000,
  });
}

/** Fetch states for selected country */
export function useStates(countryId: string) {
  return useQuery({
    queryKey: profileKeys.states(countryId),
    queryFn: () => getStates(countryId),
    enabled: Boolean(countryId),
    staleTime: 10 * 60 * 1000,
  });
}

/** Fetch districts for selected state */
export function useDistricts(stateId: string) {
  return useQuery({
    queryKey: profileKeys.districts(stateId),
    queryFn: () => getDistricts(stateId),
    enabled: Boolean(stateId),
    staleTime: 10 * 60 * 1000,
  });
}

/** Fetch organizations and departments for selected district */
export function useOrganizationData(districtId: string) {
  return useQuery({
    queryKey: profileKeys.organizationData(districtId),
    queryFn: () => getOrganizationsAndDepartments(districtId),
    enabled: Boolean(districtId),
    staleTime: 10 * 60 * 1000,
  });
}

export function useEditCollege(options: { suppressErrorToast?: boolean } = {}) {
  return useMutation({
    mutationFn: ({
      organization,
      department,
    }: {
      organization: string;
      department: string;
    }) => editCollege(organization, department),
    // A new college waits for its campus to approve the membership (ADR 0028
    // in mulearn-rs); say so, since the profile shows the college at once.
    onSuccess: (result) => {
      if (result.pending) {
        toast.info(
          result.message ??
            "Your college change waits for the campus to approve it.",
        );
      }
    },
    onError: (error) => {
      if (!options.suppressErrorToast) {
        toast.error(
          getApiResponseError(error, { fallback: "Failed to update college" }),
        );
      }
    },
  });
}

// ============================================
// Achievements Hooks
// ============================================

/** Fetch user achievements by muid */
export function useUserAchievements(muid: string) {
  return useQuery({
    queryKey: profileKeys.achievements(muid),
    queryFn: () => getUserAchievements(muid),
    enabled: !!muid,
    staleTime: PROFILE_STALE_TIME,
  });
}

/** Fetch connected DIDs for user */
export function useConnectedDIDs(muid: string) {
  return useQuery({
    queryKey: profileKeys.connectedDIDs(muid),
    queryFn: () => getConnectedDIDs(muid),
    enabled: !!muid,
    staleTime: PROFILE_STALE_TIME,
  });
}

// ============================================
// Badges Hooks
// ============================================

/** Fetch user badges by muid */
export function useBadges(muid: string) {
  return useQuery({
    queryKey: profileKeys.badges(muid),
    queryFn: () => getBadges(muid),
    enabled: !!muid,
    staleTime: PROFILE_STALE_TIME,
  });
}
