import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getCircles: vi.fn() }));

vi.mock("../api/learning-circle.api", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getCircles: mocks.getCircles,
  getMyPendingInvites: vi.fn(async () => []),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock("@/features/profile", () => ({
  useInterestGroupsList: () => ({
    data: { interestGroup: [{ id: "ig-1", name: "Web Dev" }] },
  }),
  useUserProfile: () => ({ data: undefined }),
}));

import { IgCircleList } from "./ig-circle-list";
import { IgLearningCircles } from "./ig-learning-circles";

function respondWith(count: number) {
  mocks.getCircles.mockImplementation(
    async ({
      page = 1,
      perPage = 12,
    }: {
      page?: number;
      perPage?: number;
    }) => ({
      circles: Array.from(
        { length: Math.min(perPage, count - (page - 1) * perPage) },
        (_, i) => ({
          id: `c${page}-${i}`,
          title: `Circle ${page}-${i}`,
          ig: "Web Dev",
          org: null,
          total_members: 0,
          member_info: [],
          status: "not_joined",
        }),
      ),
      pagination: { count, totalPages: Math.ceil(count / perPage) },
    }),
  );
}

function renderWithClient(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  mocks.getCircles.mockReset();
});

describe("IgLearningCircles", () => {
  it("shows the group's first 6 circles and links to its full list", async () => {
    respondWith(40);
    renderWithClient(<IgLearningCircles igId="ig-1" />);

    expect(
      await screen.findByRole("link", { name: /see all 40/i }),
    ).toHaveAttribute(
      "href",
      "/dashboard/interest-groups/ig-1/learning-circles",
    );
    expect(screen.getAllByText(/^Circle /)).toHaveLength(6);
    expect(mocks.getCircles).toHaveBeenCalledWith(
      expect.objectContaining({ ig: "ig-1", page: 1 }),
    );
  });

  it("has no See all when every circle is shown", async () => {
    respondWith(6);
    renderWithClient(<IgLearningCircles igId="ig-1" />);

    await screen.findByText("Circle 1-0");
    expect(screen.queryByRole("link", { name: /see all/i })).toBeNull();
  });
});

describe("IgCircleList", () => {
  it("filters and paginates through the backend, restarting at page 1", async () => {
    respondWith(30);
    renderWithClient(<IgCircleList igId="ig-1" />);
    const next = () => screen.findByRole("button", { name: "Go to next page" });

    fireEvent.click(await next());
    await screen.findByText("Circle 2-0");

    fireEvent.click(screen.getByRole("button", { name: "Pending" }));
    await waitFor(() =>
      expect(mocks.getCircles).toHaveBeenLastCalledWith(
        expect.objectContaining({ ig: "ig-1", status: "pending", page: 1 }),
      ),
    );

    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "react" },
    });
    await waitFor(() =>
      expect(mocks.getCircles).toHaveBeenLastCalledWith(
        expect.objectContaining({
          ig: "ig-1",
          status: "pending",
          search: "react",
          page: 1,
        }),
      ),
    );
  });

  it("keeps focus on Next while loading and on the last page, ignoring clicks", async () => {
    respondWith(24);
    renderWithClient(<IgCircleList igId="ig-1" />);
    const next = await screen.findByRole("button", { name: "Go to next page" });

    next.focus();
    fireEvent.click(next);
    await waitFor(() => expect(next).toHaveAttribute("aria-disabled", "true"));
    // jsdom keeps focus on natively disabled buttons, so check that directly.
    expect(next).not.toBeDisabled();

    await screen.findByText("Circle 2-0");
    expect(next).toHaveFocus();
    expect(next).not.toBeDisabled();

    const calls = mocks.getCircles.mock.calls.length;
    fireEvent.click(next);
    expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
    expect(mocks.getCircles).toHaveBeenCalledTimes(calls);
  });

  it("starts at page 1 again when returning to an earlier filter", async () => {
    respondWith(30);
    renderWithClient(<IgCircleList igId="ig-1" />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Go to next page" }),
    );
    await screen.findByText("Circle 2-0");

    fireEvent.click(screen.getByRole("button", { name: "Pending" }));
    await screen.findByText("Circle 1-0");
    fireEvent.click(screen.getByRole("button", { name: "All" }));

    expect(await screen.findByText("Circle 1-0")).toBeInTheDocument();
    expect(screen.queryByText("Circle 2-0")).toBeNull();
  });
});
