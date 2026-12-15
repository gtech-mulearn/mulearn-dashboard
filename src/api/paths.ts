/**
 * Freezes a path object, and every object and array in it, before any other code can reach it.
 *
 * Wrap each path object in it: `export const fooPaths = definePaths({ ... } as const);`. A frozen
 * object can't be changed through any name (an assignment to it throws in a module), so a path read
 * from it is the one its literal says. scripts/check-public-calls.ts relies on that: it works out a
 * call's endpoint from a path object only when the object is frozen here (issue 0033).
 */
export function definePaths<T extends object>(paths: T): T {
  freezeAll(paths, new WeakSet());
  return paths;
}

function freezeAll(value: object, seen: WeakSet<object>): void {
  if (seen.has(value)) return;
  seen.add(value);
  // Read each value from its descriptor, so a getter isn't called; the script never follows one.
  for (const descriptor of Object.values(
    Object.getOwnPropertyDescriptors(value),
  )) {
    const inner: unknown = descriptor.value;
    if (inner !== null && typeof inner === "object") freezeAll(inner, seen);
  }
  Object.freeze(value);
}
