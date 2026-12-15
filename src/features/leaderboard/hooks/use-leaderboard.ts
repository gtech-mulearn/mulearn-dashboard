/**
 * Leaderboard Hook
 *
 * 📍 src/features/leaderboard/hooks/use-leaderboard.ts
 *
 * TanStack Query for fetching paged, searchable leaderboard data.
 */

"use client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { queryRetry } from "@/api/query-retry";
import {
  fetchCampusLeaderboardPage,
  fetchStudentLeaderboardPage,
} from "../api";
import type {
  CollegeLeaderboardEntry,
  LeaderboardPage,
  LeaderboardPagination,
  StudentLeaderboardEntry,
} from "../schemas";
import type { Category, LeaderboardEntry, TimeFrame } from "../types";
import { leaderboardKeys } from "./query-keys";

export const LEADERBOARD_PER_PAGE = 20;

export function transformStudentLeaderboardEntries(
  data: StudentLeaderboardEntry[],
): LeaderboardEntry[] {
  return data.map((item, index) => {
    const isAnonymous = !item.full_name || item.full_name.trim() === "";
    // Rows are unique by rank, so fall back to it when muid is missing.
    const id = item.muid ?? `anon-${item.rank ?? index}`;

    const entry: LeaderboardEntry = {
      id,
      rank: item.rank ?? index + 1,
      name: isAnonymous ? "" : item.full_name,
      karma: item.total_karma,
      link: item.muid ? `/profile/${item.muid}` : undefined,
    };

    if (item.profile_pic) {
      entry.profile_pic = item.profile_pic;
    }

    return entry;
  });
}

function transformCollegeLeaderboardEntries(
  data: CollegeLeaderboardEntry[],
): LeaderboardEntry[] {
  return data.map((item, index) => ({
    id: item.id || item.code || `college-${index}`,
    rank: item.rank ?? index + 1,
    name: item.title || item.code,
    karma: item.total_karma,
    link: item.id ? `/dashboard/campus/${item.id}` : undefined,
  }));
}

export interface LeaderboardResult {
  entries: LeaderboardEntry[];
  pagination: LeaderboardPagination;
}

export function useLeaderboard(
  category: Category,
  timeframe: TimeFrame,
  search: string,
  pageIndex: number,
) {
  const monthly = timeframe === "monthly";
  const params = { monthly, search, pageIndex, perPage: LEADERBOARD_PER_PAGE };
  const isCampus = category === "campus";

  return useQuery({
    queryKey: isCampus
      ? leaderboardKeys.college(params)
      : leaderboardKeys.students(params),
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<LeaderboardResult> => {
      if (isCampus) {
        const page = await fetchCampusLeaderboardPage(monthly, params);
        return {
          entries: transformCollegeLeaderboardEntries(page.data),
          pagination: page.pagination,
        };
      }
      const page: LeaderboardPage<StudentLeaderboardEntry> =
        await fetchStudentLeaderboardPage(monthly, params);
      return {
        entries: transformStudentLeaderboardEntries(page.data),
        pagination: page.pagination,
      };
    },
    retry: queryRetry(2),
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });
}
