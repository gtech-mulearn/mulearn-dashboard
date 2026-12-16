/**
 * A value as it goes into a path: `encodeURIComponent` (dashboard #712). A value holding `?`, `#`,
 * `&`, `=`, `%` or a space stays inside its own segment or query-string value instead of ending the
 * path early. One holding `/` or `\` can't add segments either: the gateways refuse it encoded in a
 * path (src/api/request-path.ts), and a query-string value sends it whole. Every function in a path
 * object puts each value it is given through it; src/test-utils/gateway-paths.ts checks that for
 * each path object. Read a route param with `routeParam()` (src/lib/route-param.ts) before it gets
 * here: Next hands it over already encoded.
 */
export function seg(value: string | number): string {
  return encodeURIComponent(String(value));
}

/**
 * Freezes a path object, and every object and array in it, before any other code can reach it.
 *
 * Wrap each path object in it: `export const fooPaths = definePaths({ ... } as const);`. A frozen
 * object can't be changed through any name (an assignment to it throws in a module), so a path read
 * from it is the one its literal says. scripts/check-public-calls.ts relies on that: it works out a
 * call's endpoint from a path object only when the object is frozen here (issue 0033).
 *
 * It takes plain objects and arrays only: one with another prototype (a class instance, or
 * `__proto__: {...}` in a literal) throws, since the prototype isn't frozen.
 */
export function definePaths<T extends object>(paths: T): T {
  freezeAll(paths, new WeakSet());
  return paths;
}

function freezeAll(value: object, seen: WeakSet<object>): void {
  if (seen.has(value)) return;
  seen.add(value);
  const prototype = Object.getPrototypeOf(value);
  if (
    prototype !== Object.prototype &&
    prototype !== Array.prototype &&
    prototype !== null
  ) {
    throw new TypeError(
      "definePaths takes plain objects and arrays: this one has another prototype",
    );
  }
  // Every own key, a symbol too. Each value is read from its descriptor, so a getter isn't called;
  // the script never follows one.
  for (const key of Reflect.ownKeys(value)) {
    const inner: unknown = Reflect.getOwnPropertyDescriptor(value, key)?.value;
    if (inner !== null && typeof inner === "object") freezeAll(inner, seen);
  }
  Object.freeze(value);
}
