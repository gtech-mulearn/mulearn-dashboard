/**
 * A Vitest reporter that writes what the JSON report leaves out: how the run ended and how many
 * unhandled errors it had. scripts/check-test-baseline.ts reads it (--run-summary), so an
 * unhandled rejection or an interrupted run fails CI even while listed failures make Vitest exit 1.
 *
 *   bunx vitest run --reporter=default --reporter=json --outputFile.json=vitest-report.json \
 *     --reporter=./scripts/vitest-run-summary.ts
 *
 * The summary goes to vitest-run-summary.json in the working directory, or to VITEST_RUN_SUMMARY.
 */
import { writeFileSync } from "node:fs";
import type { SerializedError } from "vitest";
import type { Reporter, TestModule, TestRunEndReason } from "vitest/node";

export const RUN_SUMMARY = "vitest-run-summary.json";

export interface RunSummary {
  reason: TestRunEndReason;
  unhandledErrors: number;
  /** The first few unhandled errors' messages, to say where to look. */
  messages: string[];
}

export function summarize(
  unhandledErrors: ReadonlyArray<SerializedError>,
  reason: TestRunEndReason,
): RunSummary {
  return {
    reason,
    unhandledErrors: unhandledErrors.length,
    messages: unhandledErrors
      .slice(0, 5)
      .map((error) => `${error.name ?? "Error"}: ${error.message ?? ""}`),
  };
}

export default class RunSummaryReporter implements Reporter {
  onTestRunEnd(
    _testModules: ReadonlyArray<TestModule>,
    unhandledErrors: ReadonlyArray<SerializedError>,
    reason: TestRunEndReason,
  ): void {
    writeFileSync(
      process.env.VITEST_RUN_SUMMARY || RUN_SUMMARY,
      `${JSON.stringify(summarize(unhandledErrors, reason), null, 2)}\n`,
    );
  }
}
