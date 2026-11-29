import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/api/client", () => ({ apiClient: { get } }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("team=Design"),
}));
vi.mock("@/components/ui/markdown-renderer", () => ({
  MarkdownRenderer: () => null,
}));

import { TeamReportPageClient } from "./team-report-client";

// 330 reviews, newest first; every third one is the DESIGN team's, so most of the team's
// reviews sit past the first 200 rows of the whole list.
const reviews = Array.from({ length: 330 }, (_, i) => ({
  id: `review-${i + 1}`,
  user_id: `user-${i % 7}`,
  user_name: `Hero ${i + 1}`,
  muid: `muid-${i % 7}`,
  iso_year: 2026,
  iso_week: 40,
  team: i % 3 === 0 ? "DESIGN" : "BACKEND",
  is_on_leave: i % 10 === 0,
  hours_committed: 2,
  tasks_completed: [],
  status: "PENDING",
  created_at: "2026-11-01T00:00:00Z",
}));
const designReviews = reviews.filter((r) => r.team === "DESIGN");

// Behaves like InternWeeklyReviewListAPI (manage_interns/reviews/review_views.py): search is
// icontains over user_name, status and team; a page past the end returns the last page.
function serveReviews(url: string) {
  const params = new URL(url, "https://api.invalid").searchParams;
  const perPage = Math.max(1, Math.min(Number(params.get("perPage")), 1000));
  const search = params.get("search")?.toLowerCase();
  const matched = search
    ? reviews.filter((r) =>
        [r.user_name, r.status, r.team].some((v) =>
          v.toLowerCase().includes(search),
        ),
      )
    : reviews;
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
}

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<TeamReportPageClient />, { wrapper });
}

// A summary card's value: the card title next to its label.
const cardValue = (label: string) =>
  screen
    .getByText(label)
    .parentElement?.querySelector("[data-slot='card-title']")?.textContent;

describe("TeamReportPageClient — paging", () => {
  beforeEach(() => {
    get.mockReset();
    get.mockImplementation(serveReviews);
  });

  it("counts every review of the team while never asking for more than 100 rows", async () => {
    renderPage();
    await screen.findByText("Chronicles");

    await waitFor(() =>
      expect(cardValue("Chronicles")).toBe(String(designReviews.length)),
    );
    expect(cardValue("Total Energy")).toBe(`${designReviews.length * 2} hrs`);
    expect(cardValue("Leaves Count")).toBe(
      String(designReviews.filter((r) => r.is_on_leave).length),
    );
    expect(
      screen.getByText(`Hero ${designReviews.at(-1)?.id.split("-")[1]}`),
    ).toBeTruthy();

    expect(get.mock.calls.length).toBeGreaterThan(1);
    for (const [url] of get.mock.calls) {
      const params = new URL(url, "https://api.invalid").searchParams;
      expect(url).toMatch(/^\/api\/v1\/dashboard\/manage-interns\/reviews\/\?/);
      expect(Number(params.get("perPage"))).toBeLessThanOrEqual(100);
    }
  });
});
