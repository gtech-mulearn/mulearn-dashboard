import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/api/client", () => ({ apiClient: { get } }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import DepartmentsView from "./departments-view";

const TOTAL = 250;
const departments = Array.from({ length: TOTAL }, (_, i) => ({
  id: `dept-${i + 1}`,
  title: `Department ${i + 1}`,
}));

// Behaves like DepartmentAPI.get (CommonUtils.get_paginated_queryset): a page past the end
// comes back as the last page, never empty.
function serveDepartments(url: string) {
  const params = new URL(url, "https://api.invalid").searchParams;
  const perPage = Number(params.get("perPage"));
  const totalPages = Math.max(1, Math.ceil(TOTAL / perPage));
  const page = Math.min(Number(params.get("pageIndex")), totalPages);
  return Promise.resolve({
    hasError: false,
    statusCode: 200,
    message: {},
    response: {
      data: departments.slice((page - 1) * perPage, page * perPage),
      pagination: {
        count: TOTAL,
        totalPages,
        isNext: page < totalPages,
        isPrev: page > 1,
        nextPage: page < totalPages ? page + 1 : null,
      },
    },
  });
}

function renderView() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<DepartmentsView />, { wrapper });
}

const perPageOf = (url: string) =>
  Number(new URL(url, "https://api.invalid").searchParams.get("perPage"));

describe("DepartmentsView — CSV export", () => {
  let downloaded: string[];

  beforeEach(() => {
    get.mockReset();
    get.mockImplementation(serveDepartments);
    downloaded = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloaded.push(decodeURI(this.getAttribute("href") ?? ""));
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("exports every department while never asking for more than 100 rows", async () => {
    renderView();
    await screen.findByText("Department 1");

    fireEvent.click(screen.getByRole("button", { name: /export csv/i }));
    await waitFor(() => expect(downloaded).toHaveLength(1));

    for (const [url] of get.mock.calls) {
      expect(perPageOf(url)).toBeLessThanOrEqual(100);
    }

    const lines = downloaded[0]
      .replace("data:text/csv;charset=utf-8,", "")
      .split("\n");
    expect(lines[0]).toBe("Sl.no,Name");
    expect(lines).toHaveLength(TOTAL + 1);
    expect(lines[1]).toBe('1,"Department 1"');
    expect(lines[TOTAL]).toBe(`${TOTAL},"Department ${TOTAL}"`);
  });
});
