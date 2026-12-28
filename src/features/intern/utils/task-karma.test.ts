import { describe, expect, it } from "vitest";
import type { TQuestionnaire, TTaskComplexity, TTaskRating } from "../types";
import {
  calculateKarma,
  getAllowedComplexities,
  getLateCut,
  suggestComplexity,
} from "./task-karma";

const KEYS = [
  "duration",
  "size",
  "learning",
  "clarity",
  "dependencies",
  "risk",
  "testing",
];

// Same shape and rules as the backend's version 1 questionnaire.
const questionnaire: TQuestionnaire = {
  version: 1,
  max_score: 16,
  questions: KEYS.map((key, i) => ({
    key,
    question: key,
    options: Array.from({ length: i < 2 ? 4 : 3 }, (_, points) => ({
      points,
      label: String(points),
    })),
  })),
  bands: [
    { max_score: 3, complexity: "LOW" },
    { max_score: 7, complexity: "MEDIUM" },
    { max_score: 11, complexity: "HIGH" },
    { max_score: 16, complexity: "CRITICAL" },
  ],
  limits: [
    { question: "duration", points: 0, max_complexity: "MEDIUM" },
    { question: "duration", points: 3, min_complexity: "MEDIUM" },
  ],
  levels: ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
  max_override_levels: 1,
};

const answers = (...points: number[]) =>
  Object.fromEntries(KEYS.map((key, i) => [key, points[i]]));

describe("calculateKarma", () => {
  // The backend's full table: karma at 0, 10, 25 and 50% off.
  it.each<[TTaskComplexity, TTaskRating, number[]]>([
    ["LOW", "NEEDS_IMPROVEMENT", [25, 22, 19, 12]],
    ["LOW", "GOOD", [50, 45, 37, 25]],
    ["LOW", "EXCELLENT", [60, 54, 45, 30]],
    ["MEDIUM", "NEEDS_IMPROVEMENT", [50, 45, 37, 25]],
    ["MEDIUM", "GOOD", [100, 90, 75, 50]],
    ["MEDIUM", "EXCELLENT", [120, 108, 90, 60]],
    ["HIGH", "NEEDS_IMPROVEMENT", [75, 67, 56, 37]],
    ["HIGH", "GOOD", [150, 135, 112, 75]],
    ["HIGH", "EXCELLENT", [180, 162, 135, 90]],
    ["CRITICAL", "NEEDS_IMPROVEMENT", [125, 112, 94, 62]],
    ["CRITICAL", "GOOD", [250, 225, 187, 125]],
    ["CRITICAL", "EXCELLENT", [300, 270, 225, 150]],
  ])("%s %s", (complexity, rating, expected) => {
    expect(
      [0, 10, 25, 50].map((cut) => calculateKarma(complexity, rating, cut)),
    ).toEqual(expected);
  });
});

describe("getLateCut", () => {
  it.each([
    [0, 0],
    [1, 10],
    [2, 10],
    [3, 25],
    [7, 25],
    [8, 50],
    [400, 50],
  ])("%i days late", (days, cut) => {
    expect(getLateCut(days, "NOT_ACCEPTED")).toBe(cut);
    expect(getLateCut(days, null)).toBe(cut);
    expect(getLateCut(days, "ACCEPTED")).toBe(0);
  });
});

describe("suggestComplexity", () => {
  it.each<[number[], number, TTaskComplexity]>([
    [[2, 1, 1, 1, 1, 2, 1], 9, "HIGH"],
    [[0, 0, 0, 0, 0, 0, 0], 0, "LOW"],
    [[3, 0, 0, 0, 0, 0, 0], 3, "MEDIUM"],
    [[0, 3, 2, 2, 2, 2, 2], 13, "MEDIUM"],
    [[3, 3, 2, 2, 2, 2, 2], 16, "CRITICAL"],
  ])("%j", (points, score, complexity) => {
    expect(suggestComplexity(questionnaire, answers(...points))).toEqual({
      score,
      complexity,
    });
  });

  it("waits for every answer", () => {
    expect(suggestComplexity(questionnaire, { duration: 2 })).toBeNull();
    expect(getAllowedComplexities(questionnaire, { duration: 2 })).toEqual([]);
  });
});

describe("getAllowedComplexities", () => {
  it.each<[string, number[], TTaskComplexity[]]>([
    ["one level", [2, 1, 1, 1, 1, 2, 1], ["MEDIUM", "HIGH", "CRITICAL"]],
    ["under 4 hours", [0, 3, 2, 2, 2, 2, 2], ["LOW", "MEDIUM"]],
    ["4 or more days", [3, 0, 0, 0, 0, 0, 0], ["MEDIUM", "HIGH"]],
  ])("%s", (_name, points, allowed) => {
    expect(getAllowedComplexities(questionnaire, answers(...points))).toEqual(
      allowed,
    );
  });
});
