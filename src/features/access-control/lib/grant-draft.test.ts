import { describe, expect, it } from "vitest";
import { roleDetail } from "../testing/fixtures";
import {
  bundleTicked,
  defaultRule,
  diffDraft,
  diffSize,
  draftFrom,
  draftToGrants,
  setRule,
  toggle,
  toggleBundle,
} from "./grant-draft";

describe("draftFrom / draftToGrants", () => {
  it("round-trips, ordered by permission", () => {
    const draft = draftFrom(roleDetail().grants);
    expect(draft).toEqual({ "location.view": "everywhere" });
    expect(draftToGrants({ b: "own_campus", a: "everywhere" })).toEqual([
      { permission: "a", scope_rule: "everywhere" },
      { permission: "b", scope_rule: "own_campus" },
    ]);
  });
});

describe("defaultRule", () => {
  it("prefers the role's own scope over everywhere", () => {
    expect(defaultRule(["everywhere", "own_campus"])).toBe("own_campus");
    expect(defaultRule(["everywhere"])).toBe("everywhere");
    expect(defaultRule([])).toBeUndefined();
  });
});

describe("toggle", () => {
  it("adds with the default rule and removes again", () => {
    const added = toggle({}, "event.create", ["everywhere", "assigned"]);
    expect(added).toEqual({ "event.create": "assigned" });
    expect(toggle(added, "event.create", ["everywhere"])).toEqual({});
  });

  it("does not add a permission the role can't hold", () => {
    const draft = { a: "everywhere" };
    expect(toggle(draft, "campus.read", [])).toBe(draft);
  });

  it("still removes a held permission whose rules went away", () => {
    expect(toggle({ a: "everywhere" }, "a", [])).toEqual({});
  });
});

describe("setRule", () => {
  it("changes an allowed rule of a ticked permission only", () => {
    const draft = { a: "everywhere" };
    expect(setRule(draft, "a", "assigned", ["everywhere", "assigned"])).toEqual(
      {
        a: "assigned",
      },
    );
    expect(setRule(draft, "a", "own_zone", ["everywhere"])).toBe(draft);
    expect(setRule(draft, "b", "everywhere", ["everywhere"])).toBe(draft);
  });
});

describe("diffDraft", () => {
  it("names what is added, removed and changed", () => {
    const saved = { a: "everywhere", b: "everywhere", c: "assigned" };
    const draft = { a: "everywhere", c: "everywhere", d: "own_campus" };
    const diff = diffDraft(saved, draft);
    expect(diff).toEqual({
      added: [{ permission: "d", scope_rule: "own_campus" }],
      removed: [{ permission: "b", scope_rule: "everywhere" }],
      changed: [{ permission: "c", from: "assigned", to: "everywhere" }],
    });
    expect(diffSize(diff)).toBe(3);
  });

  it("is empty for equal sets", () => {
    expect(diffSize(diffDraft({ a: "x" }, { a: "x" }))).toBe(0);
  });
});

describe("bundles", () => {
  const allowed = {
    "location.view": ["everywhere"],
    "location.edit": ["everywhere"],
    "location.delete": [],
  };
  const actions = ["location.view", "location.edit", "location.delete"];

  it("ticks every action the role can hold, then unticks them", () => {
    const ticked = toggleBundle({ x: "everywhere" }, actions, allowed);
    expect(ticked).toEqual({
      x: "everywhere",
      "location.view": "everywhere",
      "location.edit": "everywhere",
    });
    expect(bundleTicked(ticked, actions, allowed)).toBe(true);
    expect(toggleBundle(ticked, actions, allowed)).toEqual({ x: "everywhere" });
  });

  it("is not ticked while an action is missing, and keeps existing rules", () => {
    const partial = { "location.view": "everywhere" };
    expect(bundleTicked(partial, actions, allowed)).toBe(false);
    expect(
      toggleBundle({ "location.view": "assigned" }, actions, {
        ...allowed,
        "location.view": ["everywhere", "assigned"],
      })["location.view"],
    ).toBe("assigned");
  });

  it("is never ticked when the role can hold none of it", () => {
    expect(bundleTicked({}, ["a"], { a: [] })).toBe(false);
  });
});
