import { describe, expect, it } from "vitest";
import type { AdminBroadcast } from "../schemas";
import {
  announcementAudience,
  announcementExpiry,
  announcementSourceCounts,
  countAnnouncementsByStatus,
  filterAnnouncementsByStatus,
  isAnnouncementLive,
  paginateAnnouncements,
  scopeAnnouncements,
} from "./announcements";

const NOW = new Date("2026-12-03T12:00:00Z");

function announcement(
  id: string,
  extra: Partial<AdminBroadcast> = {},
): AdminBroadcast {
  return {
    id,
    title: `Title ${id}`,
    description: `Description ${id}`,
    url: null,
    target_type: "campus",
    target_id: "c1",
    target_details: { type: "campus", name: "TKM College of Engineering" },
    created_by: "u1",
    created_by_name: "Sree Hari R",
    created_at: "2026-12-01T12:00:00Z",
    expires_at: "2026-12-09T12:00:00Z",
    source: "learning_circle",
    ...extra,
  };
}

describe("isAnnouncementLive", () => {
  it("is live until it expires", () => {
    expect(isAnnouncementLive(announcement("1"), NOW)).toBe(true);
    expect(
      isAnnouncementLive(
        announcement("1", { expires_at: "2026-11-07T00:00:00Z" }),
        NOW,
      ),
    ).toBe(false);
  });

  it("never hides a row with an unreadable date", () => {
    expect(
      isAnnouncementLive(announcement("1", { expires_at: "soon" }), NOW),
    ).toBe(true);
  });
});

describe("status counts and filters", () => {
  const list = [
    announcement("live"),
    announcement("old", { expires_at: "2026-11-30T00:00:00Z" }),
    announcement("older", { expires_at: "2026-11-07T00:00:00Z" }),
  ];

  it("counts live, expired and all", () => {
    expect(countAnnouncementsByStatus(list, NOW)).toEqual({
      live: 1,
      expired: 2,
      all: 3,
    });
  });

  it("filters by status", () => {
    const ids = (s: "live" | "expired" | "all") =>
      filterAnnouncementsByStatus(list, s, NOW).map((a) => a.id);
    expect(ids("live")).toEqual(["live"]);
    expect(ids("expired")).toEqual(["old", "older"]);
    expect(ids("all")).toEqual(["live", "old", "older"]);
  });
});

describe("scopeAnnouncements", () => {
  const list = [
    announcement("1", { title: "Hackathon week", source: "team" }),
    announcement("2", {
      title: "New Learning Circle Created",
      target_details: { type: "campus", name: "Marian Engineering College" },
    }),
    announcement("3", { created_by_name: "Afif Showfeer", source: "event" }),
  ];

  it("searches title, description, audience and creator, ignoring case", () => {
    const ids = (query: string) =>
      scopeAnnouncements(list, { source: "all", query }).map((a) => a.id);
    expect(ids("HACKATHON")).toEqual(["1"]);
    expect(ids("marian")).toEqual(["2"]);
    expect(ids("  afif ")).toEqual(["3"]);
    expect(ids("")).toEqual(["1", "2", "3"]);
  });

  it("filters by source", () => {
    expect(
      scopeAnnouncements(list, { source: "team", query: "" }).map((a) => a.id),
    ).toEqual(["1"]);
  });

  it("lists only the sources present, with counts", () => {
    expect(announcementSourceCounts(list)).toEqual([
      { source: "team", count: 1 },
      { source: "learning_circle", count: 1 },
      { source: "event", count: 1 },
    ]);
  });
});

describe("paginateAnnouncements", () => {
  const list = Array.from({ length: 45 }, (_, i) => announcement(String(i)));

  it("pages by 20 and reports the range", () => {
    const page = paginateAnnouncements(list, 3);
    expect(page.items).toHaveLength(5);
    expect(page).toMatchObject({ page: 3, pageCount: 3, from: 41, to: 45 });
  });

  it("clamps a page past the end", () => {
    expect(paginateAnnouncements(list.slice(0, 5), 4)).toMatchObject({
      page: 1,
      from: 1,
      to: 5,
    });
  });

  it("reports an empty list as 0 of 0", () => {
    expect(paginateAnnouncements([], 1)).toMatchObject({
      from: 0,
      to: 0,
      total: 0,
      pageCount: 1,
    });
  });
});

describe("announcementAudience", () => {
  it("names everyone, or the target and its kind", () => {
    expect(
      announcementAudience(announcement("1", { target_type: "global" })),
    ).toEqual({ name: "Everyone", kind: null });
    expect(announcementAudience(announcement("2"))).toEqual({
      name: "TKM College of Engineering",
      kind: "Campus",
    });
  });
});

describe("announcementExpiry", () => {
  it("reads as people say it", () => {
    expect(announcementExpiry(announcement("1"), NOW)).toMatchObject({
      live: true,
      short: "in 6 days",
      sentence: "Expires in 6 days",
    });
    expect(
      announcementExpiry(
        announcement("2", { expires_at: "2026-11-30T12:00:00Z" }),
        NOW,
      ),
    ).toMatchObject({ live: false, short: "Expired 3 days ago" });
  });
});
