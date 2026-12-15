/**
 * Shared test helper: checks that every path a path object holds or makes is one the gateways send
 * (src/api/request-path.ts, issue 0033).
 *
 * 📍 src/test-utils/gateway-paths.ts
 *
 * The gateways refuse a path with a "." or ".." segment, an empty segment or an encoded slash. Each
 * path object's own test calls this, so a path written that way fails its test instead of every
 * call to it, and no test reaches across feature boundaries. Each function is called with plain
 * ids (`id0`, `id1`, …); one that throws or makes no string is skipped. An external service's URL
 * (`https://…`) is fetched without a gateway, so it is skipped too.
 */
import { expect, it } from "vitest";
import { requestPathProblem } from "@/api/request-path";

/** Every string a path object holds, and what each of its functions makes from plain ids. */
function pathsIn(value: unknown, at: string): [string, string][] {
  if (typeof value === "string") return [[at, value]];
  if (typeof value === "function") {
    const args = Array.from({ length: value.length }, (_, i) => `id${i}`);
    let made: unknown;
    try {
      made = value(...args);
    } catch {
      return [];
    }
    return typeof made === "string" ? [[`${at}()`, made]] : [];
  }
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, inner]) =>
      pathsIn(inner, `${at}.${key}`),
    );
  }
  return [];
}

export function itMakesOnlyGatewayPaths(name: string, paths: object): void {
  it(`${name} makes only paths the gateways send`, () => {
    const all = pathsIn(paths, name).filter(
      ([, path]) => !/^https:\/\//.test(path),
    );
    expect(all.length).toBeGreaterThan(0);
    const refused = all
      .map(([at, path]) => [at, path, requestPathProblem(path)])
      .filter(([, , problem]) => problem !== null);
    expect(refused).toEqual([]);
  });
}
