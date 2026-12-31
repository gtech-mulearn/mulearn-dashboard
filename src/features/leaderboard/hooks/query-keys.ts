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

export interface CampusScoreKeyParams {
  search: string;
  pageIndex: number;
  perPage: number;
  year?: number;
  month?: number;
}

export const leaderboardKeys = {
  all: ["leaderboard"] as const,
  students: (params: LeaderboardKeyParams) =>
    [...leaderboardKeys.all, "students", params] as const,
  college: (params: LeaderboardKeyParams) =>
    [...leaderboardKeys.all, "college", params] as const,
  campusScores: () => [...leaderboardKeys.all, "campus-score"] as const,
  campusScore: (params: CampusScoreKeyParams) =>
    [...leaderboardKeys.campusScores(), params] as const,
};
