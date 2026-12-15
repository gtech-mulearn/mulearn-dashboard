import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Every blob download is a known long call: it passes the long-call limit next to its
// responseType, so the 12 s default never cuts off an export that works today (issue 0022).
const SRC = path.resolve(__dirname, "..");
const BLOB_OPTION = /responseType:\s*"blob"/g;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
      ? [full]
      : [];
  });
}

/** The options object around `index`: from the nearest `{` before it to its matching `}`. */
function enclosingObject(text: string, index: number): string {
  let depth = 0;
  let start = index;
  for (; start >= 0; start--) {
    const c = text[start];
    if (c === "}") depth++;
    else if (c === "{") {
      if (depth === 0) break;
      depth--;
    }
  }
  depth = 0;
  for (let end = start; end < text.length; end++) {
    const c = text[end];
    if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return text.slice(start, end + 1);
  }
  return text.slice(start);
}

describe("long calls", () => {
  it("give every blob download the long-call limit", () => {
    const unmarked: string[] = [];
    let downloads = 0;
    for (const file of sourceFiles(SRC)) {
      const text = readFileSync(file, "utf8");
      for (const match of text.matchAll(BLOB_OPTION)) {
        const before = text.slice(0, match.index);
        // Skip mentions in comments.
        const line = before.slice(before.lastIndexOf("\n") + 1);
        if (/^\s*(\/\/|\*)/.test(line)) continue;
        downloads++;
        if (
          !/timeoutMs:\s*LONG_CALL_TIMEOUT_MS/.test(
            enclosingObject(text, match.index),
          )
        ) {
          const lineNumber = before.split("\n").length;
          unmarked.push(`${path.relative(SRC, file)}:${lineNumber}`);
        }
      }
    }

    expect(downloads).toBeGreaterThan(0);
    expect(unmarked).toEqual([]);
  });

  // Known long calls that aren't blob downloads, each marked by name.
  const NAMED_LONG_CALLS: Array<[file: string, fn: string]> = [
    ["features/company-jobs/api/jobs.api.ts", "fetchCompanyImpactReport"],
  ];

  it.each(NAMED_LONG_CALLS)("give %s %s the long-call limit", (file, fn) => {
    const text = readFileSync(path.join(SRC, file), "utf8");
    const start = text.indexOf(`function ${fn}(`);
    expect(start).toBeGreaterThan(-1);
    const body = enclosingObject(text, text.indexOf("{\n", start) + 1);

    expect(body).toMatch(/timeoutMs:\s*LONG_CALL_TIMEOUT_MS/);
  });
});
