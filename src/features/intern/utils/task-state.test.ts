import { describe, expect, it } from "vitest";
import {
  getTaskState,
  isAwaitingLead,
  type TTaskState,
  type TTaskStateInput,
} from "./task-state";

const task = (
  status: TTaskStateInput["status"],
  is_verified = false,
  appraisal_status: TTaskStateInput["appraisal_status"] = null,
): TTaskStateInput => ({ status, is_verified, appraisal_status });

describe("getTaskState", () => {
  it.each<[TTaskState, TTaskStateInput]>([
    ["NOT_STARTED", task("NOT_STARTED")],
    ["IN_PROGRESS", task("IN_PROGRESS")],
    ["ON_HOLD", task("ON_HOLD")],
    ["OVERDUE", task("OVERDUE")],
    ["WAITING_FOR_LEAD", task("WAITING_FOR_REVIEW")],
    ["WAITING_FOR_LEAD", task("COMPLETED")],
    ["RETURNED", task("COMPLETED", false, "RETURNED")],
    ["WAITING_FOR_APPRAISAL", task("COMPLETED", true, "PENDING")],
    ["APPRAISED", task("COMPLETED", true, "APPROVED")],
    ["VERIFIED", task("COMPLETED", true)],
    ["VERIFIED", task("IN_PROGRESS", true)],
  ])("%s", (state, input) => {
    expect(getTaskState(input)).toBe(state);
  });

  it("knows who has to act", () => {
    expect(isAwaitingLead(task("COMPLETED", false, "RETURNED"))).toBe(true);
    expect(isAwaitingLead(task("COMPLETED", true, "PENDING"))).toBe(false);
    expect(isAwaitingLead(task("IN_PROGRESS"))).toBe(false);
  });
});
