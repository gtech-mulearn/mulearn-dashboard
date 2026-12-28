import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { reviewTask, hasRoleMock } = vi.hoisted(() => ({
  reviewTask: vi.fn(),
  hasRoleMock: vi.fn(() => false),
}));

vi.mock("../../api/task-verification.api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../api/task-verification.api")>()),
  reviewTask,
}));
vi.mock("@/hooks/use-permissions", () => ({
  usePermissions: () => ({ hasRole: hasRoleMock }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { TaskReviewDialog } from "./task-review-dialog";

const task = {
  id: "t1",
  title: "Build a CLI",
  hashtag: "#cli",
  karma: 200,
  approval_status: "pending" as const,
};

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { mutations: { retry: false } } })
      }
    >
      {children}
    </QueryClientProvider>
  );
}

describe("TaskReviewDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hasRoleMock.mockReturnValue(false);
  });

  it("needs a reason, then sends request_changes with it", async () => {
    reviewTask.mockResolvedValue(undefined);
    render(
      <TaskReviewDialog
        task={task}
        action="request_changes"
        open
        onOpenChange={vi.fn()}
      />,
      { wrapper },
    );

    fireEvent.click(screen.getByRole("button", { name: "Request Changes" }));
    expect(
      await screen.findByText("Add a reason so the requester knows why."),
    ).toBeInTheDocument();
    expect(reviewTask).not.toHaveBeenCalled();

    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "  Lower the karma " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Request Changes" }));
    await waitFor(() =>
      expect(reviewTask).toHaveBeenCalledWith("t1", {
        action: "request_changes",
        reason: "Lower the karma",
      }),
    );
  });

  it("hides admin-only overrides from non-Admins and sends minimal approve payload", async () => {
    hasRoleMock.mockReturnValue(false);
    reviewTask.mockResolvedValue(undefined);

    render(
      <TaskReviewDialog
        task={task}
        action="approve"
        open
        onOpenChange={vi.fn()}
      />,
      { wrapper },
    );

    expect(
      screen.queryByText(/Task Settings \(Admin only/i),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Approve & Publish" }));
    await waitFor(() =>
      expect(reviewTask).toHaveBeenCalledWith("t1", { action: "approve" }),
    );
  });

  it("sends only the admin override fields that were edited", async () => {
    hasRoleMock.mockReturnValue(true);
    reviewTask.mockResolvedValue(undefined);

    render(
      <TaskReviewDialog
        task={task}
        action="approve"
        open
        onOpenChange={vi.fn()}
      />,
      { wrapper },
    );

    fireEvent.click(screen.getByText(/Task Settings \(Admin only/i));
    fireEvent.change(screen.getByLabelText("Bonus Karma"), {
      target: { value: "50" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Approve & Publish" }));
    await waitFor(() =>
      expect(reviewTask).toHaveBeenCalledWith("t1", {
        action: "approve",
        bonus_karma: 50,
      }),
    );
  });

  it("includes usage_count and variable_karma only when modified", async () => {
    hasRoleMock.mockReturnValue(true);
    reviewTask.mockResolvedValue(undefined);

    render(
      <TaskReviewDialog
        task={task}
        action="approve"
        open
        onOpenChange={vi.fn()}
      />,
      { wrapper },
    );

    fireEvent.click(screen.getByText(/Task Settings \(Admin only/i));
    fireEvent.change(screen.getByLabelText("Usage Count"), {
      target: { value: "3" },
    });
    fireEvent.click(screen.getByLabelText("Variable Karma"));

    fireEvent.click(screen.getByRole("button", { name: "Approve & Publish" }));
    await waitFor(() =>
      expect(reviewTask).toHaveBeenCalledWith("t1", {
        action: "approve",
        usage_count: 3,
        variable_karma: true,
      }),
    );
  });

  it("lets Admins explicitly clear an existing bonus deadline", async () => {
    hasRoleMock.mockReturnValue(true);
    reviewTask.mockResolvedValue(undefined);

    render(
      <TaskReviewDialog
        task={task}
        action="approve"
        open
        onOpenChange={vi.fn()}
      />,
      { wrapper },
    );

    fireEvent.click(screen.getByText(/Task Settings \(Admin only/i));
    fireEvent.click(screen.getByLabelText("Clear existing deadline"));

    fireEvent.click(screen.getByRole("button", { name: "Approve & Publish" }));
    await waitFor(() =>
      expect(reviewTask).toHaveBeenCalledWith("t1", {
        action: "approve",
        bonus_time: null,
      }),
    );
  });

  it("preserves a replacement bonus deadline if clear is checked then unchecked", async () => {
    hasRoleMock.mockReturnValue(true);
    reviewTask.mockResolvedValue(undefined);

    render(
      <TaskReviewDialog
        task={task}
        action="approve"
        open
        onOpenChange={vi.fn()}
      />,
      { wrapper },
    );

    fireEvent.click(screen.getByText(/Task Settings \(Admin only/i));
    const deadlineInput = screen.getByLabelText(
      "Bonus Deadline (optional)",
    ) as HTMLInputElement;
    fireEvent.change(deadlineInput, { target: { value: "2026-12-31T18:30" } });

    const clearCheckbox = screen.getByLabelText("Clear existing deadline");
    fireEvent.click(clearCheckbox);
    expect(deadlineInput).toBeDisabled();

    fireEvent.click(clearCheckbox);
    expect(deadlineInput).not.toBeDisabled();
    expect(deadlineInput.value).toBe("2026-12-31T18:30");

    fireEvent.click(screen.getByRole("button", { name: "Approve & Publish" }));
    await waitFor(() =>
      expect(reviewTask).toHaveBeenCalledWith("t1", {
        action: "approve",
        bonus_time: new Date("2026-12-31T18:30").toISOString(),
      }),
    );
  });
});
