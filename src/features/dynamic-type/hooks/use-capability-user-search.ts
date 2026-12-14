/**
 * Capability User Search Hook
 *
 * 📍 src/features/dynamic-type/hooks/use-capability-user-search.ts
 *
 * Searches users by name or muid to grant a dynamic capability. Runs once
 * the trimmed query has at least 2 characters.
 */

"use client";

import { useQuery } from "@tanstack/react-query";
import { searchCapabilityUsers } from "../api";
import { dynamicTypeKeys } from "./query-keys";

export const MIN_CAPABILITY_SEARCH_LENGTH = 2;

export function useCapabilityUserSearch(query: string) {
  const trimmed = query.trim();
  return useQuery({
    queryKey: dynamicTypeKeys.userSearch(trimmed),
    queryFn: () => searchCapabilityUsers(trimmed),
    enabled: trimmed.length >= MIN_CAPABILITY_SEARCH_LENGTH,
    staleTime: 30 * 1000,
  });
}
