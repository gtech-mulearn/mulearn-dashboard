import type {
  TComplexityAnswers,
  TLateReasonStatus,
  TQuestionnaire,
  TTaskComplexity,
  TTaskRating,
} from "../types";

// Live previews of what the server calculates. They must match the backend's
// `utils/intern_task_karma.py` and `utils/intern_task_complexity.py`.

const BASE_KARMA: Record<TTaskComplexity, number> = {
  LOW: 50,
  MEDIUM: 100,
  HIGH: 150,
  CRITICAL: 250,
};

const RATING_PERCENT: Record<TTaskRating, number> = {
  NEEDS_IMPROVEMENT: 50,
  GOOD: 100,
  EXCELLENT: 120,
};

export const TASK_COMPLEXITIES = Object.keys(BASE_KARMA) as TTaskComplexity[];

export const RATING_OPTIONS: { value: TTaskRating; label: string }[] = [
  { value: "NEEDS_IMPROVEMENT", label: "Needs improvement" },
  { value: "GOOD", label: "Good" },
  { value: "EXCELLENT", label: "Excellent" },
];

export function formatRating(rating: TTaskRating): string {
  return RATING_OPTIONS.find((o) => o.value === rating)?.label ?? rating;
}

/** Percent taken off for a late submission. */
export function getLateCut(
  daysLate: number,
  lateReasonStatus?: TLateReasonStatus | null,
): number {
  if (daysLate <= 0 || lateReasonStatus === "ACCEPTED") return 0;
  if (daysLate >= 8) return 50;
  return daysLate >= 3 ? 25 : 10;
}

/** Rounded to the nearest whole number; an exact half goes down (112.5 → 112). */
export function calculateKarma(
  complexity: TTaskComplexity,
  rating: TTaskRating,
  lateCut = 0,
): number {
  const scaled =
    BASE_KARMA[complexity] * RATING_PERCENT[rating] * (100 - lateCut);
  return Math.ceil((2 * scaled - 10_000) / 20_000);
}

export function isQuestionnaireComplete(
  questionnaire: TQuestionnaire,
  answers: TComplexityAnswers,
): boolean {
  return questionnaire.questions.every((q) => answers[q.key] !== undefined);
}

/** Levels the answers' `limits` allow, lowest first. */
function getLevelsInLimits(
  { levels, limits }: TQuestionnaire,
  answers: TComplexityAnswers,
): TTaskComplexity[] {
  let low = 0;
  let high = levels.length - 1;
  for (const limit of limits) {
    if (answers[limit.question] !== limit.points) continue;
    if (limit.min_complexity) {
      low = Math.max(low, levels.indexOf(limit.min_complexity));
    }
    if (limit.max_complexity) {
      high = Math.min(high, levels.indexOf(limit.max_complexity));
    }
  }
  return levels.slice(low, high + 1);
}

/** Score and suggested level, or null until every question is answered. */
export function suggestComplexity(
  questionnaire: TQuestionnaire,
  answers: TComplexityAnswers,
): { score: number; complexity: TTaskComplexity } | null {
  if (!isQuestionnaireComplete(questionnaire, answers)) return null;
  const score = questionnaire.questions.reduce(
    (sum, q) => sum + answers[q.key],
    0,
  );
  const band = questionnaire.bands.find((b) => score <= b.max_score);
  const inLimits = getLevelsInLimits(questionnaire, answers);
  if (!band || inLimits.length === 0) return null;
  if (inLimits.includes(band.complexity)) {
    return { score, complexity: band.complexity };
  }
  const { levels } = questionnaire;
  const highest = inLimits[inLimits.length - 1];
  return {
    score,
    complexity:
      levels.indexOf(band.complexity) > levels.indexOf(highest)
        ? highest
        : inLimits[0],
  };
}

/** Levels a Lead may choose: near the suggestion and inside the limits. */
export function getAllowedComplexities(
  questionnaire: TQuestionnaire,
  answers: TComplexityAnswers,
): TTaskComplexity[] {
  const suggestion = suggestComplexity(questionnaire, answers);
  if (!suggestion) return [];
  const { levels, max_override_levels } = questionnaire;
  const suggested = levels.indexOf(suggestion.complexity);
  return getLevelsInLimits(questionnaire, answers).filter(
    (level) =>
      Math.abs(levels.indexOf(level) - suggested) <= max_override_levels,
  );
}
