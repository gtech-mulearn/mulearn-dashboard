/**
 * Fetch every page of a paginated list endpoint.
 *
 * 📍 src/lib/fetch-all-pages.ts
 *
 * For code that needs the whole set at once (a CSV export, a total, a check across every row).
 * Requests at most MAX_PAGE_SIZE rows per call and stops at the last page reported by the
 * backend's pagination block. The backend (CommonUtils.get_paginated_queryset) answers a page
 * past the end with the last page again, not an empty one, so stopping on an empty page would
 * never end: the stop condition is `totalPages`.
 * See docs/architecture/05-data-fetching-and-state.md#lists-and-paging.
 */

/** The most rows the dashboard asks for in one request (backend caps perPage at 200, then 100). */
export const MAX_PAGE_SIZE = 100;

export interface PageOf<T> {
  data: T[];
  pagination: { totalPages: number };
}

export async function fetchAllPages<T>(
  fetchPage: (pageIndex: number, perPage: number) => Promise<PageOf<T>>,
  perPage: number = MAX_PAGE_SIZE,
): Promise<T[]> {
  const size = Math.max(1, Math.min(perPage, MAX_PAGE_SIZE));
  const rows: T[] = [];
  for (let pageIndex = 1; ; pageIndex++) {
    const page = await fetchPage(pageIndex, size);
    rows.push(...page.data);
    // Written as "not less than" so a missing or non-numeric totalPages also stops.
    if (!(pageIndex < page.pagination.totalPages)) return rows;
  }
}
