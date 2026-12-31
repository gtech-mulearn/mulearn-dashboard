/**
 * Leaderboard Feature
 *
 * 📍 src/features/leaderboard/index.ts
 *
 * Public API for the leaderboard feature.
 * Import from here, not from internal files.
 */

// API functions (for direct use if needed)
export {
  fetchCampusLeaderboard,
  fetchCampusLeaderboardPage,
  fetchCampusScorePage,
  fetchStudentLeaderboard,
  fetchStudentLeaderboardPage,
} from "./api";

// Components
export {
  CampusScoreView,
  CategorySelector,
  LeaderboardCard,
  LeaderboardControls,
  LeaderboardView,
  Podium,
  TimeFrameToggle,
} from "./components";

// Hooks (primary way to use the feature)
export {
  leaderboardKeys,
  useCampusScoreBoard,
  useCampusScoreRow,
  useLeaderboard,
} from "./hooks";
export type {
  CampusScoreEntry,
  CollegeLeaderboardEntry,
  CollegeLeaderboardResponse,
  LeaderboardPage,
  LeaderboardPagination,
  StudentLeaderboardEntry,
  StudentLeaderboardResponse,
} from "./schemas";
// Schemas
export {
  ApiResponseSchema,
  CampusScoreEntrySchema,
  CampusScorePageResponseSchema,
  CollegeLeaderboardEntrySchema,
  CollegeLeaderboardPageResponseSchema,
  CollegeLeaderboardResponseSchema,
  StudentLeaderboardEntrySchema,
  StudentLeaderboardPageResponseSchema,
  StudentLeaderboardResponseSchema,
} from "./schemas";

// Types
export type {
  Category,
  CategorySelectorProps,
  GeneralToggleProps,
  KarmaCategory,
  LeaderboardCardProps,
  LeaderboardData,
  LeaderboardEntry,
  PodiumProps,
  TimeFrame,
} from "./types";
