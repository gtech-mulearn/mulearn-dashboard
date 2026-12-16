/**
 * Shared test helper: checks a path object (src/api/paths.ts). Each path object's own test calls
 * itChecksPaths, so a wrong path fails its test instead of every call to it, and no test reaches
 * across feature boundaries.
 *
 * 📍 src/test-utils/gateway-paths.ts
 *
 * - Every path it holds or makes is one the gateways send (src/api/request-path.ts, issue 0033):
 *   no "." or ".." segment, no empty segment, no encoded slash. Each function is called with plain
 *   ids (`id0`, `id1`, …).
 * - Every function encodes each value it is given (seg, dashboard #712): called with values that
 *   hold `/`, `?`, `#`, `\`, `%`, `&`, `=`, `@`, `+`, a space and a letter outside ASCII, it makes
 *   the path it makes for plain ids, with each value, encoded whole, where its id was. It takes
 *   plain values only, each its own parameter: one with a default, a rest parameter or an object
 *   would get no hostile value here, so it fails. So does one that throws only on hostile values.
 *   (`seg()` leaves `.` alone, so a `..` value is refused where the call is sent, by
 *   src/api/request-path.ts, not here.)
 *
 * A function that throws or makes no string for plain ids is skipped by both. An external
 * service's URL (`https://…`) is fetched without a gateway, so it is skipped too.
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

/** Every function a path object holds, each with where it is. */
function functionsIn(
  value: unknown,
  at: string,
): [string, (...args: string[]) => unknown][] {
  if (typeof value === "function") return [[at, value as never]];
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, inner]) =>
      functionsIn(inner, `${at}.${key}`),
    );
  }
  return [];
}

/**
 * Whether `make` takes only plain values, each its own parameter: no default, rest parameter or
 * destructured object. Read from its source, which keeps its parameter list (types are stripped).
 */
function takesPlainValues(make: (...args: string[]) => unknown): boolean {
  const list =
    /^(?:async\s+)?(?:function\b\s*)?[\w$]*\s*\(([^)]*)\)/.exec(
      make.toString(),
    )?.[1] ?? /^(?:async\s+)?([\w$]+)\s*=>/.exec(make.toString())?.[1];
  if (list === undefined) return false;
  return list
    .split(",")
    .map((param) => param.trim())
    .filter(Boolean)
    .every((param) => /^[\w$]+$/.test(param));
}

/** What `make` makes from `args`, or null when it throws or makes no string. */
function made(make: (...args: string[]) => unknown, args: string[]) {
  try {
    const path = make(...args);
    return typeof path === "string" ? path : null;
  } catch {
    return null;
  }
}

export function itChecksPaths(name: string, paths: object): void {
  it(`${name} encodes every value it puts in a path`, () => {
    const unencoded = functionsIn(paths, name).flatMap(([at, make]) => {
      if (!takesPlainValues(make))
        return [[`${at}()`, "takes no plain values"]];
      const plain = Array.from({ length: make.length }, (_, i) => `id${i}`);
      const hostile = plain.map((_, i) => `v${i}/?#\\%&= @+é`);
      const fromPlain = made(make, plain);
      const fromHostile = made(make, hostile);
      if (fromPlain === null) return [];
      if (fromHostile === null)
        return [[`${at}()`, "throws on hostile values"]];
      const placed = hostile.reduce(
        (path, value, i) =>
          path.split(encodeURIComponent(value)).join(`id${i}`),
        fromHostile,
      );
      return placed === fromPlain ? [] : [[`${at}()`, fromHostile]];
    });
    expect(unencoded).toEqual([]);
  });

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
