/**
 * Leaderboard Feature Schemas
 *
 * 📍 src/features/leaderboard/schemas/leaderboard.schema.ts
 *
 * Zod schemas for all leaderboard-related API responses.
 */

import { z } from "zod";

export const ApiResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({
    hasError: z.boolean(),
    statusCode: z.number(),
    message: z.record(z.string(), z.array(z.string())).optional(),
    response: dataSchema,
  });

export const StudentLeaderboardEntrySchema = z.object({
  muid: z
    .string()
    .nullish()
    .transform((value) => value ?? undefined),
  full_name: z
    .string()
    .nullish()
    .transform((value) => value ?? ""),
  institution: z
    .string()
    .nullish()
    .transform((value) => value ?? undefined),
  total_karma: z.coerce.number(),
  profile_pic: z
    .string()
    .nullish()
    .transform((value) => value ?? undefined),
  // Only present on paged responses (real position on the whole board).
  rank: z.number().optional(),
});

export const CollegeLeaderboardEntrySchema = z.object({
  id: z.string().optional(),
  code: z.string(),
  title: z.string().optional(),
  total_karma: z.number(),
  students: z.number().optional(),
  total_students: z.number().optional(),
  rank: z.number().optional(),
});

export const LeaderboardPaginationSchema = z.object({
  count: z.number(),
  totalPages: z.number(),
  isNext: z.boolean(),
  isPrev: z.boolean(),
  nextPage: z.number().nullable(),
});

const pagedSchema = <T extends z.ZodTypeAny>(entry: T) =>
  z.object({
    data: z.array(entry),
    pagination: LeaderboardPaginationSchema,
  });

// No params: plain top-20 array (used by the home widget).
export const StudentLeaderboardResponseSchema = ApiResponseSchema(
  z.array(StudentLeaderboardEntrySchema),
);

export const CollegeLeaderboardResponseSchema = ApiResponseSchema(
  z.array(CollegeLeaderboardEntrySchema),
);

// With search/pageIndex/perPage: paged object, every row has a rank.
export const StudentLeaderboardPageResponseSchema = ApiResponseSchema(
  pagedSchema(StudentLeaderboardEntrySchema),
);

export const CollegeLeaderboardPageResponseSchema = ApiResponseSchema(
  pagedSchema(CollegeLeaderboardEntrySchema),
);

export const CampusScoreEntrySchema = z.object({
  rank: z.number(),
  id: z.string(),
  code: z.string().nullable(),
  title: z.string(),
  student_karma: z.number(),
  karma_score: z.number(),
  lc_count: z.number(),
  mument_count: z.number(),
  ip_count: z.number(),
  cvp_count: z.number(),
  campus_points: z.number(),
  total_score: z.number(),
});

export const CampusScorePageResponseSchema = ApiResponseSchema(
  pagedSchema(CampusScoreEntrySchema),
);

export type CampusScoreEntry = z.infer<typeof CampusScoreEntrySchema>;

export type LeaderboardPagination = z.infer<typeof LeaderboardPaginationSchema>;
export type LeaderboardPage<T> = {
  data: T[];
  pagination: LeaderboardPagination;
};

export type StudentLeaderboardEntry = z.infer<
  typeof StudentLeaderboardEntrySchema
>;
export type CollegeLeaderboardEntry = z.infer<
  typeof CollegeLeaderboardEntrySchema
>;

export type StudentLeaderboardResponse = z.infer<
  typeof StudentLeaderboardResponseSchema
>;
export type CollegeLeaderboardResponse = z.infer<
  typeof CollegeLeaderboardResponseSchema
>;
