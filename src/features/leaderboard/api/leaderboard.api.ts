/**
 * Leaderboard API Functions
 *
 * 📍 src/features/leaderboard/api/leaderboard.api.ts
 *
 * All leaderboard-related API calls go through here.
 * NO direct fetch calls in components or hooks.
 * NO React dependencies - this is pure data layer.
 *
 * Pattern: Validate full response, extract and return inner data.
 */

import { apiClient } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import {
  type CampusScoreEntry,
  CampusScorePageResponseSchema,
  type CollegeLeaderboardEntry,
  CollegeLeaderboardPageResponseSchema,
  CollegeLeaderboardResponseSchema,
  type LeaderboardPage,
  type StudentLeaderboardEntry,
  StudentLeaderboardPageResponseSchema,
  StudentLeaderboardResponseSchema,
} from "@/features/leaderboard";

/**
 * Fetch student leaderboard (overall or monthly)
 */
export async function fetchStudentLeaderboard(
  monthly: boolean = false,
): Promise<StudentLeaderboardEntry[]> {
  const endpoint = monthly
    ? endpoints.leaderboard.studentsMonthly
    : endpoints.leaderboard.students;

  const response = await apiClient.get(
    endpoint,
    StudentLeaderboardResponseSchema,
  );
  return response.response;
}

export interface LeaderboardPageParams {
  search: string;
  pageIndex: number;
  perPage: number;
}

function pagedUrl(endpoint: string, params: LeaderboardPageParams) {
  const qs = new URLSearchParams({
    pageIndex: String(params.pageIndex),
    perPage: String(params.perPage),
  });
  if (params.search) qs.set("search", params.search);
  return `${endpoint}?${qs}`;
}

/**
 * Paged + searchable student leaderboard. Rows carry their true board `rank`.
 * Always send pageIndex (even page 1) so pages never mix with the cached top-20.
 */
export async function fetchStudentLeaderboardPage(
  monthly: boolean,
  params: LeaderboardPageParams,
): Promise<LeaderboardPage<StudentLeaderboardEntry>> {
  const endpoint = monthly
    ? endpoints.leaderboard.studentsMonthly
    : endpoints.leaderboard.students;
  const response = await apiClient.get(
    pagedUrl(endpoint, params),
    StudentLeaderboardPageResponseSchema,
  );
  return response.response;
}

/**
 * Paged + searchable college leaderboard.
 */
export async function fetchCampusLeaderboardPage(
  monthly: boolean,
  params: LeaderboardPageParams,
): Promise<LeaderboardPage<CollegeLeaderboardEntry>> {
  const endpoint = monthly
    ? endpoints.leaderboard.collegeMonthly
    : endpoints.leaderboard.college;
  const response = await apiClient.get(
    pagedUrl(endpoint, params),
    CollegeLeaderboardPageResponseSchema,
  );
  return response.response;
}

/**
 * Fetch college leaderboard (overall or monthly)
 */
export async function fetchCampusLeaderboard(
  monthly: boolean = false,
): Promise<CollegeLeaderboardEntry[]> {
  const endpoint = monthly
    ? endpoints.leaderboard.collegeMonthly
    : endpoints.leaderboard.college;

  const response = await apiClient.get(
    endpoint,
    CollegeLeaderboardResponseSchema,
  );
  return response.response;
}

export interface CampusScorePeriod {
  /** Leave both out for the all-time board. */
  year?: number;
  /** 1 to 12; needs `year`. */
  month?: number;
}

/** Campus Score board: student karma plus approved campus work. */
export async function fetchCampusScorePage(
  params: LeaderboardPageParams & CampusScorePeriod,
): Promise<LeaderboardPage<CampusScoreEntry>> {
  let url = pagedUrl(endpoints.leaderboard.campusScore, params);
  if (params.year) url += `&year=${params.year}`;
  if (params.year && params.month) url += `&month=${params.month}`;
  const response = await apiClient.get(url, CampusScorePageResponseSchema);
  return response.response;
}
