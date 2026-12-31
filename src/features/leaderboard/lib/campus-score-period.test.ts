import { describe, expect, it } from "vitest";
import { ApiError } from "@/api/errors";
import { isNoDataForPeriod } from "./campus-score-period";

const fail = (status: number, text: string) =>
  new ApiError(status, text, { hasError: true, message: { general: [text] } });

describe("isNoDataForPeriod", () => {
  it("is only the empty-period 400, never another failure", () => {
    expect(isNoDataForPeriod(fail(400, "no data for this period"))).toBe(true);
    expect(isNoDataForPeriod(fail(400, "month needs year"))).toBe(false);
    expect(isNoDataForPeriod(fail(500, "no data for this period"))).toBe(false);
    expect(isNoDataForPeriod(null)).toBe(false);
  });
});
