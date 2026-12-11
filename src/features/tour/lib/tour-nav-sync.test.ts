import { afterEach, describe, expect, it } from "vitest";
import { NAV_ITEMS } from "@/lib/nav-config";
import { groupTourId, resolveTourElement } from "./resolve-tour-element";
import { TOUR_STEP_REGISTRY } from "./step-registry";

// The tour finds sidebar rows by `data-tour-id` = nav item id, so the two
// must stay in step.
describe("tour and sidebar stay in sync", () => {
  it("nav item ids are unique (a duplicate makes the tour hit the wrong row)", () => {
    const ids = NAV_ITEMS.map((item) => item.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it("every tour step with a navId points at a real nav item", () => {
    const ids = new Set(NAV_ITEMS.map((item) => item.id));
    const missing = Object.entries(TOUR_STEP_REGISTRY).flatMap(([key, steps]) =>
      steps
        .filter((step) => step.navId && !ids.has(step.navId))
        .map((step) => `${key}:${step.id}:${step.navId}`),
    );
    expect(missing).toEqual([]);
  });
});

describe("resolveTourElement", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("returns the row itself when it is on screen", () => {
    document.body.innerHTML = `
      <button data-tour-id="${groupTourId("mentoring")}"></button>
      <a data-tour-id="mentor-sessions"></a>`;
    expect(resolveTourElement("mentor-sessions")?.tagName).toBe("A");
  });

  it("falls back to the workspace header when the row is in a closed workspace", () => {
    document.body.innerHTML = `<button data-tour-id="${groupTourId("mentoring")}"></button>`;
    expect(resolveTourElement("mentor-sessions")?.tagName).toBe("BUTTON");
  });

  it("returns null for a row with no workspace and no element", () => {
    document.body.innerHTML = "";
    expect(resolveTourElement("home")).toBeNull();
  });
});
