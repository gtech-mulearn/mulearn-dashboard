import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/api/client", () => ({ apiClient: { get } }));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

import { OnboardDialog } from "./onboard-dialog";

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

// The interns list behaves like ManageInternAPI.get (CommonUtils.get_paginated_queryset; the
// client unwraps the envelope). The user search returns an onboarded intern from page 2 and a
// user who is not an intern yet.
function serve(url: string) {
  const params = new URL(url, "https://api.invalid").searchParams;
  if (url.startsWith(INTERNS_URL)) {
    const perPage = Math.max(1, Math.min(Number(params.get("perPage")), 1000));
    const totalPages = Math.max(1, Math.ceil(TOTAL / perPage));
    const page = Math.min(Number(params.get("pageIndex") || 1), totalPages);
    return Promise.resolve({
      data: interns.slice((page - 1) * perPage, page * perPage),
      pagination: {
        count: TOTAL,
        totalPages,
        isNext: page < totalPages,
        isPrev: page > 1,
        nextPage: page < totalPages ? page + 1 : null,
      },
    });
  }
  return Promise.resolve({
    hasError: false,
    statusCode: 200,
    message: {},
    response: {
      data: [
        { id: "user-140", full_name: "Intern 140", muid: "intern-140@mulearn" },
        {
          id: "user-new",
          full_name: "Intern Hopeful",
          muid: "hopeful@mulearn",
        },
      ],
    },
  });
}

function renderDialog() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(
    <OnboardDialog open onOpenChange={() => {}} guildOptions={["DESIGN"]} />,
    { wrapper },
  );
}

const internListCalls = () =>
  get.mock.calls.filter(([url]) => String(url).startsWith(INTERNS_URL));

describe("OnboardDialog — excluding onboarded interns", () => {
  beforeEach(() => {
    get.mockReset();
    get.mockImplementation(serve);
  });

  it("hides interns from every page while never asking for more than 100 rows", async () => {
    renderDialog();
    await waitFor(() => expect(internListCalls()).toHaveLength(2));

    const input = screen.getByPlaceholderText(/search intern by name or muid/i);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "intern" } });

    await screen.findByText("Intern Hopeful");
    expect(screen.queryByText("Intern 140")).toBeNull();

    for (const [url] of internListCalls()) {
      const params = new URL(url, "https://api.invalid").searchParams;
      expect(Number(params.get("perPage"))).toBeLessThanOrEqual(100);
    }
  });
});
