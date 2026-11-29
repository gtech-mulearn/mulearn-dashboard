import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/api/client", () => ({ apiClient: { get } }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import TaskTypeView from "./task-type-view";

const TOTAL = 230;
const taskTypes = Array.from({ length: TOTAL }, (_, i) => ({
  id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
  // Not "Type 1": the shared Table renders any value Date() can parse as a date.
  title: `kind_${i + 1}`,
  created_by: "Admin",
  created_at: "2026-01-01T00:00:00Z",
  updated_by: "Admin",
  updated_at: "2026-01-02T00:00:00Z",
}));

// Behaves like TaskTypeCrudAPI.get (CommonUtils.get_paginated_queryset): a page past the
// end comes back as the last page, never empty.
function serveTaskTypes(url: string) {
  const params = new URL(url, "https://api.invalid").searchParams;
  const perPage = Number(params.get("perPage"));
  const totalPages = Math.max(1, Math.ceil(TOTAL / perPage));
  const page = Math.min(Number(params.get("pageIndex")), totalPages);
  return Promise.resolve({
    hasError: false,
    statusCode: 200,
    message: {},
    response: {
      data: taskTypes.slice((page - 1) * perPage, page * perPage),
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
  return render(<TaskTypeView />, { wrapper });
}

const perPageOf = (url: string) =>
  Number(new URL(url, "https://api.invalid").searchParams.get("perPage"));

describe("TaskTypeView — CSV export", () => {
  let downloaded: string[];

  beforeEach(() => {
    get.mockReset();
    get.mockImplementation(serveTaskTypes);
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

  it("exports every task type while never asking for more than 100 rows", async () => {
    renderView();
    await screen.findByText("kind_1");

    fireEvent.click(screen.getByRole("button", { name: /export csv/i }));
    await waitFor(() => expect(downloaded).toHaveLength(1));

    for (const [url] of get.mock.calls) {
      expect(perPageOf(url)).toBeLessThanOrEqual(100);
    }

    const lines = downloaded[0]
      .replace("data:text/csv;charset=utf-8,", "")
      .split("\n");
    expect(lines[0]).toBe("Title,Updated On,Updated By,Created On,Created By");
    expect(lines).toHaveLength(TOTAL + 1);
    expect(lines[1]).toBe(
      '"kind_1","2026-01-02T00:00:00Z","Admin","2026-01-01T00:00:00Z","Admin"',
    );
    expect(lines[TOTAL]).toContain(`"kind_${TOTAL}"`);
  });
});
