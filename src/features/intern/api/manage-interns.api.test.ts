import { beforeEach, describe, expect, it, vi } from "vitest";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/api/client", () => ({ apiClient: { get } }));

import { manageInternsApi } from "./manage-interns.api";

/**
 * Serves a list the way CommonUtils.get_paginated_queryset does (utils/utils.py): perPage is
 * clamped, `search` is an icontains match over the view's search fields, and a page past the
 * end comes back as the last page, never empty. The client unwraps the `response` envelope, so
 * the mock returns the unwrapped `{ data, pagination }`.
 */
function serve<T extends Record<string, unknown>>(
  rows: T[],
  searchFields: (keyof T)[],
) {
  return (url: string) => {
    const params = new URL(url, "https://api.invalid").searchParams;
    const perPage = Math.max(1, Math.min(Number(params.get("perPage")), 1000));
    const search = params.get("search")?.toLowerCase();
    const matched = search
      ? rows.filter((row) =>
          searchFields.some((f) =>
            String(row[f] ?? "")
              .toLowerCase()
              .includes(search),
          ),
        )
      : rows;
    const totalPages = Math.max(1, Math.ceil(matched.length / perPage));
    const page = Math.min(Number(params.get("pageIndex") || 1), totalPages);
    return Promise.resolve({
      data: matched.slice((page - 1) * perPage, page * perPage),
      pagination: {
        count: matched.length,
        totalPages,
        isNext: page < totalPages,
        isPrev: page > 1,
        nextPage: page < totalPages ? page + 1 : null,
      },
    });
  };
}

const paramsOf = (url: string) =>
  new URL(url, "https://api.invalid").searchParams;

describe("manageInternsApi.getAllInterns", () => {
  beforeEach(() => get.mockReset());

  it("pages the intern list 100 rows at a time until the last page", async () => {
    const interns = Array.from({ length: 250 }, (_, i) => ({
      id: `intern-${i + 1}`,
      muid: `muid-${i + 1}`,
      full_name: `Intern ${i + 1}`,
    }));
    get.mockImplementation(serve(interns, ["full_name"]));

    const rows = await manageInternsApi.getAllInterns();

    expect(rows.map((r) => r.id)).toEqual(interns.map((r) => r.id));
    expect(get).toHaveBeenCalledTimes(3);
    for (const [url] of get.mock.calls) {
      expect(url).toMatch(/^\/api\/v1\/dashboard\/manage-interns\/interns\/\?/);
      expect(Number(paramsOf(url).get("perPage"))).toBe(100);
      // created_at ties for whole bulk imports; sortBy makes the backend add a pk tiebreak,
      // so pages don't skip or repeat rows (utils/utils.py get_paginated_queryset).
      expect(paramsOf(url).get("sortBy")).toBe("-created_at");
    }
    expect(
      get.mock.calls.map(([url]) => paramsOf(url).get("pageIndex")),
    ).toEqual(["1", "2", "3"]);
  });
});

describe("manageInternsApi.getAllWeeklyReviews", () => {
  beforeEach(() => get.mockReset());

  it("pages the weekly reviews 100 rows at a time and passes the search on", async () => {
    const reviews = Array.from({ length: 330 }, (_, i) => ({
      id: `review-${i + 1}`,
      user_name: `User ${i + 1}`,
      status: "PENDING",
      team: i % 2 === 0 ? "DESIGN" : "BACKEND",
    }));
    get.mockImplementation(serve(reviews, ["user_name", "status", "team"]));

    const rows = await manageInternsApi.getAllWeeklyReviews({
      search: "design",
    });

    expect(rows).toHaveLength(165);
    expect(rows.every((r) => r.team === "DESIGN")).toBe(true);
    expect(get).toHaveBeenCalledTimes(2);
    for (const [url] of get.mock.calls) {
      expect(url).toMatch(/^\/api\/v1\/dashboard\/manage-interns\/reviews\/\?/);
      expect(Number(paramsOf(url).get("perPage"))).toBe(100);
      expect(paramsOf(url).get("search")).toBe("design");
      expect(paramsOf(url).get("sortBy")).toBe("-created_at");
    }
  });
});
