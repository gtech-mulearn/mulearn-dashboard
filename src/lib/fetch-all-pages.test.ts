import { describe, expect, it, vi } from "vitest";
import { fetchAllPages, MAX_PAGE_SIZE } from "./fetch-all-pages";

/**
 * A fake paginated endpoint with the backend's behaviour
 * (utils/utils.py CommonUtils.get_paginated_queryset): perPage is clamped, and a page
 * past the end returns the last page again instead of an empty one.
 */
function fakeEndpoint(total: number) {
  const rows = Array.from({ length: total }, (_, i) => `row-${i + 1}`);
  return vi.fn(async (pageIndex: number, perPage: number) => {
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const page = Math.min(pageIndex, totalPages);
    return {
      data: rows.slice((page - 1) * perPage, page * perPage),
      pagination: {
        count: total,
        totalPages,
        isNext: page < totalPages,
        isPrev: page > 1,
      },
    };
  });
}

describe("fetchAllPages", () => {
  it("pages at 100 rows until the last page and returns every row in order", async () => {
    const fetchPage = fakeEndpoint(250);
    const rows = await fetchAllPages(fetchPage);

    expect(MAX_PAGE_SIZE).toBe(100);
    expect(rows).toHaveLength(250);
    expect(rows[0]).toBe("row-1");
    expect(rows[249]).toBe("row-250");
    expect(fetchPage.mock.calls).toEqual([
      [1, 100],
      [2, 100],
      [3, 100],
    ]);
  });

  it("makes one request when everything fits on one page", async () => {
    const fetchPage = fakeEndpoint(40);
    expect(await fetchAllPages(fetchPage)).toHaveLength(40);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it("stops after one request when the list is empty", async () => {
    const fetchPage = fakeEndpoint(0);
    expect(await fetchAllPages(fetchPage)).toEqual([]);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it("stops at the last page even when it is exactly full", async () => {
    const fetchPage = fakeEndpoint(200);
    expect(await fetchAllPages(fetchPage)).toHaveLength(200);
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it("never asks for more than 100 rows", async () => {
    const fetchPage = fakeEndpoint(150);
    await fetchAllPages(fetchPage, 1000);
    for (const [, perPage] of fetchPage.mock.calls) {
      expect(perPage).toBeLessThanOrEqual(100);
    }
  });

  it("passes a page's error through", async () => {
    const fetchPage = vi.fn().mockRejectedValue(new Error("boom"));
    await expect(fetchAllPages(fetchPage)).rejects.toThrow("boom");
  });
});
