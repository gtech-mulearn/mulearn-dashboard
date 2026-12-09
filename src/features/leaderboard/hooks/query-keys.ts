/**
 * Leaderboard Query Keys
 *
 * 📍 src/features/leaderboard/hooks/query-keys.ts
 */

export interface LeaderboardKeyParams {
  monthly: boolean;
  search: string;
  pageIndex: number;
  perPage: number;
}

export const leaderboardKeys = {
  all: ["leaderboard"] as const,
  students: (params: LeaderboardKeyParams) =>
    [...leaderboardKeys.all, "students", params] as const,
  college: (params: LeaderboardKeyParams) =>
    [...leaderboardKeys.all, "college", params] as const,
};
