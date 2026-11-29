import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/api/client", () => ({
  apiClient: { get, post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { AdminTasksPageClient } from "./admin-tasks-client";

// 150 onboarded interns: the last 50 sit on the second page of 100.
const TOTAL = 150;
const interns = Array.from({ length: TOTAL }, (_, i) => ({
  id: `link-${i + 1}`,
  user: `user-${i + 1}`,
  full_name: `Intern ${i + 1}`,
  muid: `intern-${i + 1}@mulearn`,
  guild: "DESIGN",
  status: "ACTIVE",
  role: "Intern",
  created_at: "2026-11-01T00:00:00Z",
}));

const INTERNS_URL = "/api/v1/dashboard/manage-interns/interns/";

function paged<T>(rows: T[], url: string) {
  const params = new URL(url, "https://api.invalid").searchParams;
  const perPage = Math.max(1, Math.min(Number(params.get("perPage")), 1000));
  const totalPages = Math.max(1, Math.ceil(rows.length / perPage));
  const page = Math.min(Number(params.get("pageIndex") || 1), totalPages);
  return {
    data: rows.slice((page - 1) * perPage, page * perPage),
    pagination: {
      count: rows.length,
      totalPages,
      isNext: page < totalPages,
      isPrev: page > 1,
      nextPage: page < totalPages ? page + 1 : null,
    },
  };
}

// The interns list behaves like ManageInternAPI.get (CommonUtils.get_paginated_queryset: a page
// past the end returns the last page); the client unwraps the envelope.
function serve(url: string) {
  if (url.startsWith(INTERNS_URL)) return Promise.resolve(paged(interns, url));
  if (url.startsWith("/api/v1/dashboard/manage-interns/tasks/"))
    return Promise.resolve(paged([], url));
  if (url.startsWith("/api/v1/dashboard/intern/guilds/"))
    return Promise.resolve([]);
  return Promise.resolve({});
}

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<AdminTasksPageClient />, { wrapper });
}

const internListCalls = () =>
  get.mock.calls.filter(([url]) => String(url).startsWith(INTERNS_URL));

describe("AdminTasksPageClient — assignee picker", () => {
  beforeEach(() => {
    get.mockReset();
    get.mockImplementation(serve);
  });

  it("finds an intern from the second page while never asking for more than 100 rows", async () => {
    renderPage();
    await waitFor(() => expect(internListCalls()).toHaveLength(2));

    fireEvent.click(screen.getByRole("button", { name: /assign new task/i }));
    const input = await screen.findByPlaceholderText(
      /search intern by name or muid/i,
    );
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "Intern 140" } });

    expect(await screen.findByText("@intern-140@mulearn")).toBeTruthy();

    for (const [url] of internListCalls()) {
      const params = new URL(url, "https://api.invalid").searchParams;
      expect(Number(params.get("perPage"))).toBeLessThanOrEqual(100);
    }
  });
});
