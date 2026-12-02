/**
 * Dynamic Users Hook
 *
 * 📍 src/features/dynamic-type/hooks/use-dynamic-users.ts
 *
 * TanStack Query hook for fetching dynamic user-type mappings.
 * The raw nested response is flattened in the `select` option.
 */

"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchDynamicUsers } from "../api";
import { flattenDynamicUsers } from "../schemas";
import type { DynamicUserItem } from "../types";
import { dynamicTypeKeys } from "./query-keys";

/** Fetch dynamic user-type mappings, optionally filtered to a single type. */
export function useDynamicUsers(type?: string) {
  return useQuery({
    queryKey: dynamicTypeKeys.users(type),
    queryFn: () => fetchDynamicUsers(type),
    select: (groups): DynamicUserItem[] => flattenDynamicUsers(groups),
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
}
