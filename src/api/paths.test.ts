import { describe, expect, it } from "vitest";
import { definePaths } from "./paths";

describe("definePaths", () => {
  it("freezes the object and every object and array in it", () => {
    const paths = definePaths({
      a: "/api/v1/a/",
      nested: { b: "/api/v1/b/", list: ["/api/v1/c/"] },
      make: (id: string) => `/api/v1/d/${id}/`,
    });
    expect(Object.isFrozen(paths)).toBe(true);
    expect(Object.isFrozen(paths.nested)).toBe(true);
    expect(Object.isFrozen(paths.nested.list)).toBe(true);
    expect(paths.make("1")).toBe("/api/v1/d/1/");
  });

  it("makes a write throw, and keeps the path the literal says", () => {
    const paths = definePaths({ a: "/api/v1/a/", nested: { b: "/api/v1/b/" } });
    const writable = paths as { a: string; nested: { b: string } };
    expect(() => {
      writable.a = "/api/v1/other/";
    }).toThrow(TypeError);
    expect(() => {
      writable.nested.b = "/api/v1/other/";
    }).toThrow(TypeError);
    expect(() => Object.defineProperty(paths, "c", { value: "/x/" })).toThrow(
      TypeError,
    );
    expect(paths.a).toBe("/api/v1/a/");
    expect(paths.nested.b).toBe("/api/v1/b/");
  });

  it("returns for an object that holds itself, and never calls a getter", () => {
    const cyclic: { self?: unknown; a: string } = { a: "/api/v1/a/" };
    cyclic.self = cyclic;
    let calls = 0;
    const withGetter = {
      get x() {
        calls += 1;
        return { y: "/api/v1/y/" };
      },
    };
    expect(definePaths(cyclic).self).toBe(cyclic);
    definePaths(withGetter);
    expect(calls).toBe(0);
    expect(Object.isFrozen(withGetter)).toBe(true);
  });

  it("freezes an object under a symbol key", () => {
    const key = Symbol("k");
    const paths = definePaths({ [key]: { a: "/api/v1/a/" } });
    expect(Object.isFrozen(paths[key])).toBe(true);
  });

  it("throws for an object with another prototype, which it can't freeze", () => {
    class Holder {
      a = "/api/v1/a/";
    }
    expect(() => definePaths({ nested: new Holder() })).toThrow(TypeError);
    expect(() =>
      definePaths({ __proto__: { a: "/api/v1/a/" } } as object),
    ).toThrow(TypeError);
    expect(() => definePaths({ none: Object.create(null) })).not.toThrow();
  });
});
