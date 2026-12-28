import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { IgTaskItem } from "../../schemas/ig-tasks.schema";

const { fetchIgTasksMock, fetchLeadInterestGroupsMock, searchParamsState } =
  vi.hoisted(() => ({
    fetchIgTasksMock: vi.fn(),
    fetchLeadInterestGroupsMock: vi.fn(),
    searchParamsState: { ig_id: "ig-1" as string | null },
  }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => ({
    get: (key: string) => (key === "ig_id" ? searchParamsState.ig_id : null),
  }),
}));
vi.mock("../../api/ig-tasks.api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../api/ig-tasks.api")>()),
  fetchIgTasks: fetchIgTasksMock,
  fetchLeadInterestGroups: fetchLeadInterestGroupsMock,
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { IgTasksView } from "./ig-tasks-view";

const igOneTask: IgTaskItem = {
  id: "task-ig-1",
  title: "IG One Task",
  hashtag: "#ig-one",
  karma: 100,
  active: false,
  variable_karma: false,
  usage_count: 1,
  ig: "Web Development",
  ig_id: "ig-1",
  type: "Challenge",
  approval_status: "pending",
  skills: [],
};

function createWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  };
}

describe("IgTasksView IG switching", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    searchParamsState.ig_id = "ig-1";
    fetchLeadInterestGroupsMock.mockResolvedValue({
      data: [
        { id: "ig-1", name: "Web Development", code: "WEBDEV" },
        { id: "ig-2", name: "AI", code: "AI" },
      ],
      totalPages: 1,
      totalItems: 2,
      isNext: false,
      isPrev: false,
    });
  });

  it("hides previous IG rows, actions, and pagination while loading a newly selected IG", async () => {
    const wrapper = createWrapper();
    fetchIgTasksMock.mockImplementation((params: { ig_id?: string }) => {
      if (params.ig_id === "ig-1") {
        return Promise.resolve({
          data: [igOneTask],
          totalPages: 2,
          totalItems: 12,
          isNext: true,
          isPrev: false,
        });
      }
      // Keep ig-2 request pending so we verify ig-1 rows are not actionable
      return new Promise(() => {});
    });

    const { rerender } = render(<IgTasksView />, { wrapper });

    expect(await screen.findByText("IG One Task")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Edit and resubmit task" }),
    ).toBeEnabled();
    expect(screen.getByRole("button", { name: "Delete task" })).toBeEnabled();
    expect(screen.getByText(/Page 1 of 2/i)).toBeInTheDocument();

    // Switch to ig-2 via URL param change -> ig-1 rows must disappear while loading
    searchParamsState.ig_id = "ig-2";
    rerender(<IgTasksView />);

    await waitFor(() =>
      expect(fetchIgTasksMock).toHaveBeenCalledWith(
        expect.objectContaining({ ig_id: "ig-2" }),
      ),
    );

    expect(screen.queryByText("IG One Task")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Edit and resubmit task" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Delete task" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Page 1 of 2/i)).not.toBeInTheDocument();
  });
});
