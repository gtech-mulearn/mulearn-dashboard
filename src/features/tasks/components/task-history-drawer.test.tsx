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
      { wrapper: createWrapper() },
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

  it("does not show the previous task's history while loading a different task", async () => {
    const wrapper = createWrapper();
    fetchTaskHistory.mockImplementation((taskId: string) => {
      if (taskId === "task-1") {
        return Promise.resolve({
          data: [
            {
              id: "h-1",
              action_type: "TASK_REVIEW",
              actor: { id: "u-1", full_name: "Task One Reviewer" },
              old_data: { approval_status: "pending" },
              new_data: { approval_status: "rejected" },
              remarks: "Secret task one remark",
              created_at: "2026-12-15T10:30:00Z",
            },
          ],
          totalPages: 1,
          totalItems: 1,
          isNext: false,
          isPrev: false,
        });
      }
      // Keep task-2 loading so we verify task-1 data is not flashed
      return new Promise(() => {});
    });

    const { rerender } = render(
      <TaskHistoryDrawer
        taskId="task-1"
        taskTitle="Task One"
        open
        onOpenChange={vi.fn()}
      />,
      { wrapper },
    );

    expect(await screen.findByText("Task One Reviewer")).toBeInTheDocument();

    // Close and open an uncached second task
    rerender(
      <TaskHistoryDrawer taskId={null} open={false} onOpenChange={vi.fn()} />,
    );
    rerender(
      <TaskHistoryDrawer
        taskId="task-2"
        taskTitle="Task Two"
        open
        onOpenChange={vi.fn()}
      />,
    );

    expect(screen.getByText("Task Two")).toBeInTheDocument();
    expect(screen.queryByText("Task One Reviewer")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Secret task one remark"),
    ).not.toBeInTheDocument();
  });
});
