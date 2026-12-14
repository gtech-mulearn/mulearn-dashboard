/**
 * Compare a Vitest JSON report with the failure baseline, a shrink-only list of the tests
 * that already fail on dev.
 *
 *   bun scripts/check-test-baseline.ts vitest-report.json            check
 *   bun scripts/check-test-baseline.ts vitest-report.json --update   remove entries that no longer fail
 *   ... --vitest-exit-code=<code>   also check the run's exit code (CI passes it)
 *   ... --run-summary=<path>        also check the run summary scripts/vitest-run-summary.ts wrote (CI passes it)
 *
 * Exits 1 when a failing test or test file isn't listed, when a listed test no longer fails (it
 * passes, or it no longer exists), when the list isn't sorted, or when the report is missing or
 * unreadable. With --vitest-exit-code, it also exits 1 when the exit code isn't explained by the
 * report: Vitest crashed or was stopped (a code other than 0 or 1), exited 1 with nothing failing
 * in the report, or exited 0 with failures in it (the report is from another run).
 * With --run-summary, it also exits 1 when the run had an unhandled error or was interrupted, which
 * the JSON report leaves out and which the exit code can't show while listed tests fail.
 * A test still pending at the end of the run never finished (its worker crashed or was stopped):
 * its file is reported as "(tests never finished)", which no baseline entry can excuse.
 * --update never adds a failure to the list; it seeds the list only when the list doesn't exist yet.
 * Rules: docs/architecture/github-issues/README.md#rules-for-the-check-scripts.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const BASELINE = "scripts/allowlists/test-baseline.txt";

const HEADER = [
  "# Tests that fail on dev today. This list only shrinks: fix a test, never add one.",
  "# A failing test that isn't listed fails CI, and so does a listed test that passes or no longer exists.",
  "# Format: <file> > <full test name>, sorted. After a fix, remove its line with:",
  "#   bunx vitest run --reporter=json --outputFile=vitest-report.json; bun scripts/check-test-baseline.ts vitest-report.json --update",
];

interface AssertionResult {
  title: string;
  fullName?: string;
  ancestorTitles?: string[];
  status: string;
}

interface TestFileResult {
  name: string;
  status: string;
  message?: string;
  assertionResults: AssertionResult[];
}

export interface VitestReport {
  testResults: TestFileResult[];
}

/** A file that failed before running a test: an import error, or no tests found. */
const LOAD_FAILURE = "(file failed to load)";
/** A file that failed outside its tests: a beforeAll or afterAll hook threw. */
const FILE_FAILURE = "(file failed outside its tests)";
/**
 * A file with a test still pending when the run ended: its worker crashed or was stopped. Vitest
 * then reports the file as passed and the tests it didn't reach as pending.
 */
export const UNFINISHED = "(tests never finished)";

const slashes = (p: string) => p.replace(/\\/g, "/");

function relativeFile(name: string, root: string): string {
  const file = slashes(name);
  const base = `${slashes(root).replace(/\/$/, "")}/`;
  return file.toLowerCase().startsWith(base.toLowerCase())
    ? file.slice(base.length)
    : file;
}

/**
 * Every failing test as "<file> > <full test name>", plus files that failed outside their tests:
 * before running one ("(file failed to load)"), or in a beforeAll or afterAll hook ("(file failed
 * outside its tests)").
 *
 * Vitest marks a file whose hook throws as failed, but reports its tests as skipped (beforeAll) or
 * passed (afterAll), so no test id shows it. A file counts as failed outside its tests when it is
 * failed with no failing test, or when it carries a file-level error (`message`, set by a top-level
 * hook). A hook inside a describe block leaves `message` empty, so in a file that also has a
 * failing test, it can't be told apart from that test's failure.
 */
export function failingTests(report: VitestReport, root: string): string[] {
  const ids = new Set<string>();
  for (const file of report.testResults) {
    const rel = relativeFile(file.name, root);
    const failed = file.assertionResults.filter((a) => a.status === "failed");
    for (const a of failed) {
      const name =
        a.fullName ?? [...(a.ancestorTitles ?? []), a.title].join(" ");
      ids.add(`${rel} > ${name}`);
    }
    if (file.assertionResults.some((a) => a.status === "pending")) {
      ids.add(`${rel} > ${UNFINISHED}`);
    }
    if (file.status !== "failed") continue;
    if (file.assertionResults.length === 0) {
      ids.add(`${rel} > ${LOAD_FAILURE}`);
    } else if (failed.length === 0 || file.message) {
      ids.add(`${rel} > ${FILE_FAILURE}`);
    }
  }
  return [...ids].sort();
}

/**
 * Why Vitest's exit code doesn't match its report, if it doesn't. Vitest exits 1 when a test or
 * file fails, and also after an unhandled error, which the JSON report doesn't record; any other
 * non-zero code means it crashed or was stopped.
 */
export function exitCodeProblem(
  exitCode: number,
  failing: string[],
): string | undefined {
  if (exitCode === 0) {
    return failing.length > 0
      ? "Vitest exited 0, but the report lists failures: it isn't this run's report."
      : undefined;
  }
  if (exitCode === 1) {
    return failing.length === 0
      ? "Vitest exited 1, but its report shows nothing failing. Look for an unhandled error in Vitest's output."
      : undefined;
  }
  return `Vitest exited with code ${exitCode}, which isn't a test failure: it crashed or was stopped. See its output.`;
}

/**
 * Why the run summary (scripts/vitest-run-summary.ts) fails the run, if it does: an unhandled
 * error, an interrupted run, or a summary that is missing or unreadable.
 */
export function runSummaryProblem(path: string): string | undefined {
  if (!existsSync(path))
    return `Run summary not found: ${path}. Run Vitest with --reporter=./scripts/vitest-run-summary.ts.`;
  let summary: unknown;
  try {
    summary = JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    return `Can't read ${path}: ${e instanceof Error ? e.message : String(e)}`;
  }
  const record =
    typeof summary === "object" && summary !== null
      ? (summary as Record<string, unknown>)
      : {};
  const { reason, unhandledErrors, messages } = record;
  if (typeof unhandledErrors !== "number" || typeof reason !== "string")
    return `Not a Vitest run summary: ${path}`;
  if (unhandledErrors > 0) {
    const shown = Array.isArray(messages) ? messages.map(String) : [];
    return [
      `Vitest had ${unhandledErrors} unhandled error${unhandledErrors === 1 ? "" : "s"}. A test leaked a rejection or an exception; see Vitest's output.`,
      ...shown.map((m) => `  ${m}`),
    ].join("\n");
  }
  if (reason === "interrupted")
    return "The Vitest run was interrupted before every test ran.";
  return undefined;
}

/** The value of --run-summary=<path>: undefined when absent, null when malformed. */
function readRunSummaryArg(args: string[]): string | null | undefined {
  const arg = args.find((a) => a.startsWith("--run-summary"));
  if (arg === undefined) return undefined;
  const match = /^--run-summary=(.+)$/.exec(arg);
  return match ? match[1] : null;
}

/** The value of --vitest-exit-code=<code>: undefined when absent, null when malformed. */
function readExitCode(args: string[]): number | null | undefined {
  const arg = args.find((a) => a.startsWith("--vitest-exit-code"));
  if (arg === undefined) return undefined;
  const match = /^--vitest-exit-code=(\d+)$/.exec(arg);
  return match ? Number(match[1]) : null;
}

export function readBaseline(text: string): {
  entries: string[];
  sorted: boolean;
} {
  const entries = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  const sorted = entries.every((e, i) => i === 0 || entries[i - 1] <= e);
  return { entries, sorted };
}

export function compare(
  failing: string[],
  listed: string[],
): { newFailures: string[]; noLongerFailing: string[] } {
  const f = new Set(failing);
  const l = new Set(listed);
  return {
    newFailures: failing.filter((t) => !l.has(t)).sort(),
    noLongerFailing: listed.filter((t) => !f.has(t)).sort(),
  };
}

function readReport(path: string): VitestReport | string {
  if (!existsSync(path))
    return `Report not found: ${path}. Run: bunx vitest run --reporter=json --outputFile=${path}`;
  try {
    const data = JSON.parse(readFileSync(path, "utf8"));
    if (!Array.isArray(data?.testResults))
      return `Not a Vitest JSON report (no testResults): ${path}`;
    return data as VitestReport;
  } catch (e) {
    return `Can't read ${path}: ${e instanceof Error ? e.message : String(e)}`;
  }
}

export function run(
  args: string[],
  io: { root: string; baseline?: string; error: (line: string) => void },
): number {
  const update = args.includes("--update");
  const reportArg = args.find((a) => !a.startsWith("--"));
  const exitCode = readExitCode(args);
  const summaryArg = readRunSummaryArg(args);
  if (!reportArg || exitCode === null || summaryArg === null) {
    io.error(
      "Usage: bun scripts/check-test-baseline.ts <vitest-report.json> [--update] [--vitest-exit-code=<code>] [--run-summary=<path>]",
    );
    return 1;
  }
  const at = (p: string) => (isAbsolute(p) ? p : resolve(io.root, p));
  const report = readReport(at(reportArg));
  if (typeof report === "string") {
    io.error(report);
    return 1;
  }
  const failing = failingTests(report, io.root);
  const problems = [
    exitCode === undefined ? undefined : exitCodeProblem(exitCode, failing),
    summaryArg === undefined ? undefined : runSummaryProblem(at(summaryArg)),
  ].filter((p): p is string => p !== undefined);
  const problem = problems.length > 0 ? problems.join("\n") : undefined;
  if (problem && update) {
    io.error(problem);
    io.error("The baseline is not updated from this run.");
    return 1;
  }
  const baselinePath = at(io.baseline ?? BASELINE);

  if (!existsSync(baselinePath)) {
    if (!update) {
      io.error(`Baseline not found: ${baselinePath}. Create it with --update.`);
      return 1;
    }
    mkdirSync(dirname(baselinePath), { recursive: true });
    writeFileSync(baselinePath, `${[...HEADER, ...failing].join("\n")}\n`);
    io.error(`Seeded ${baselinePath} with ${failing.length} failing tests.`);
    return 0;
  }

  const text = readFileSync(baselinePath, "utf8");
  const { entries, sorted } = readBaseline(text);
  const { newFailures, noLongerFailing } = compare(failing, entries);

  if (update) {
    const keep = new Set(noLongerFailing);
    const lines = text.split(/\r?\n/).filter((l) => !keep.has(l.trim()));
    writeFileSync(baselinePath, `${lines.join("\n").replace(/\n+$/, "")}\n`);
    for (const t of noLongerFailing) io.error(`Removed: ${t}`);
    for (const t of newFailures)
      io.error(`New failure (not added, fix it instead): ${t}`);
    return newFailures.length ? 1 : 0;
  }

  for (const t of newFailures)
    io.error(`New failure, not in the baseline: ${t}`);
  for (const t of noLongerFailing)
    io.error(`Listed but no longer failing, remove it from the baseline: ${t}`);
  if (!sorted)
    io.error(
      `${io.baseline ?? BASELINE} is not sorted (plain code-unit order).`,
    );
  if (problem) io.error(problem);
  const bad =
    newFailures.length +
    noLongerFailing.length +
    (sorted ? 0 : 1) +
    (problem ? 1 : 0);
  if (bad === 0)
    io.error(
      `Test baseline OK: ${failing.length} known failures, no new ones.`,
    );
  return bad ? 1 : 0;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  process.exit(
    run(process.argv.slice(2), {
      root: process.cwd(),
      error: (l) => console.error(l),
    }),
  );
}
