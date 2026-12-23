import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { fetchTaskHistory } = vi.hoisted(() => ({
  fetchTaskHistory: vi.fn(),
}));

vi.mock("../api/ig-tasks.api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api/ig-tasks.api")>()),
  fetchTaskHistory,
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { TaskHistoryDrawer } from "./task-history-drawer";

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      {children}
    </QueryClientProvider>
  );
}

describe("TaskHistoryDrawer", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders audit entries with actor, remarks, and changed fields", async () => {
    fetchTaskHistory.mockResolvedValue({
      data: [
        {
          id: "h-1",
          action_type: "TASK_REVIEW",
          actor: { id: "u-1", full_name: "Cluster Lead Name" },
          old_data: { approval_status: "pending", active: false },
          new_data: {
            approval_status: "changes_requested",
            active: false,
            rejection_reason: "Clarify submission steps.",
          },
          remarks: "Clarify submission steps.",
          created_at: "2026-12-15T10:30:00Z",
        },
      ],
      totalPages: 1,
      totalItems: 1,
      isNext: false,
      isPrev: false,
    });

    render(
      <TaskHistoryDrawer
        taskId="task-1"
        taskTitle="Build a REST API"
        taskHashtag="#webdev-rest-api"
        open
        onOpenChange={vi.fn()}
      />,
      { wrapper },
    );

    await waitFor(() =>
      expect(fetchTaskHistory).toHaveBeenCalledWith("task-1", {
        action_type: undefined,
        pageIndex: 1,
        perPage: 20,
        sortBy: "-created_at",
      }),
    );

    expect(await screen.findByText("Reviewed")).toBeInTheDocument();
    expect(screen.getByText("Cluster Lead Name")).toBeInTheDocument();
    expect(
      screen.getAllByText("Clarify submission steps.").length,
    ).toBeGreaterThan(0);
    expect(screen.getByText("changes_requested")).toBeInTheDocument();
  });
});
