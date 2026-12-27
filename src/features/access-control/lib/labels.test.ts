import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { catalogue, personAccess, webGroup } from "../testing/fixtures";
import {
  areaLabel,
  becauseText,
  directRules,
  groupByArea,
  humanize,
  linkState,
  matches,
  needsGroup,
  relativeTime,
  roleKindLabel,
  scopeKindLabel,
  scopeRuleLabel,
  scopeText,
} from "./labels";

describe("labels", () => {
  it("names known values and keeps unknown ones readable", () => {
    expect(scopeKindLabel("ig_campus")).toBe("IG chapter");
    expect(scopeRuleLabel("own_zone")).toBe("Their zone");
    expect(roleKindLabel("system")).toBe("System");
    expect(areaLabel("ig")).toBe("Interest groups");
    expect(areaLabel("career_lab")).toBe("Career lab");
    expect(scopeKindLabel("planet")).toBe("Planet");
    expect(humanize("")).toBe("");
    expect(humanize("access.edit")).toBe("Access edit");
  });

  it("needs a group for ig and ig_campus roles only", () => {
    expect(needsGroup("ig")).toBe(true);
    expect(needsGroup("ig_campus")).toBe(true);
    for (const kind of ["none", "campus", "zone", "district"])
      expect(needsGroup(kind)).toBe(false);
  });
});

describe("scopeText and becauseText", () => {
  it("reads every scope", () => {
    expect(scopeText("everywhere")).toBe("Everywhere");
    expect(scopeText({ igs: [webGroup, { ...webGroup, name: "AI" }] })).toBe(
      "Web Development, AI",
    );
    expect(scopeText({ igs: [] })).toBe("Nowhere");
    expect(scopeText(null)).toBe("Nowhere");
  });

  it("names the role or the direct grant", () => {
    const [byRole] = personAccess.effective[0].because;
    expect(becauseText(byRole)).toBe("Content Reviewer");
    expect(becauseText({ direct: "g-1" })).toBe("Given directly");
  });
});

describe("linkState", () => {
  const link = personAccess.links[0];
  it("lets the flags win over state", () => {
    expect(linkState(link)).toBe("held");
    expect(linkState({ ...link, state: "pending" })).toBe("pending");
    expect(linkState({ ...link, inactive: true })).toBe("inactive");
    expect(linkState({ ...link, expired: true, inactive: true })).toBe(
      "expired",
    );
    expect(linkState({ ...link, revoked: true, expired: true })).toBe(
      "revoked",
    );
    expect(linkState({ ...link, revoked_at: "2026-12-01T00:00:00Z" })).toBe(
      "revoked",
    );
  });
});

describe("directRules", () => {
  it("maps scope kinds to rules, in order, once each", () => {
    expect(directRules(catalogue.permissions[2])).toEqual([
      "everywhere",
      "assigned",
      "own_campus",
    ]);
    expect(
      directRules({
        ...catalogue.permissions[0],
        scopes: ["ig_campus", "ig", "zone"],
      }),
    ).toEqual(["assigned", "own_zone"]);
    expect(directRules(undefined)).toEqual([]);
  });
});

describe("groupByArea", () => {
  it("groups in order of first appearance", () => {
    const groups = groupByArea([
      catalogue.permissions[2],
      catalogue.permissions[0],
      catalogue.permissions[1],
    ]);
    expect(groups.map((g) => [g.area, g.permissions.length])).toEqual([
      ["event", 1],
      ["location", 2],
    ]);
    expect(groups[1].label).toBe("Location");
  });
});

describe("relativeTime", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-27T12:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("reads past times and refuses missing ones", () => {
    expect(relativeTime("2026-12-27T11:57:00Z")).toBe("3 minutes ago");
    expect(relativeTime(null)).toBe("—");
    expect(relativeTime("garbage")).toBe("—");
  });
});

describe("matches", () => {
  it("is case-blind, ignores nulls and matches all on empty", () => {
    expect(matches("", "x")).toBe(true);
    expect(matches("LOC", "location.view")).toBe(true);
    expect(matches("zzz", "location.view", null)).toBe(false);
    expect(matches("rev", null, "content_reviewer")).toBe(true);
  });
});
