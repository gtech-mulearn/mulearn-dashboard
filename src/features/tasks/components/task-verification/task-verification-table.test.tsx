import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TaskVerificationItem } from "../../schemas/task-verification.schema";

const { fetchPendingTasksMock } = vi.hoisted(() => ({
  fetchPendingTasksMock: vi.fn(),
}));

vi.mock("../../api/task-verification.api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../api/task-verification.api")>()),
  fetchPendingTasks: fetchPendingTasksMock,
}));
vi.mock("@/hooks/use-permissions", () => ({
  usePermissions: () => ({ hasRole: () => false }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import {
  getSubmitterLabel,
  TaskVerificationTable,
} from "./task-verification-table";

const baseTask: TaskVerificationItem = {
  id: "task-1",
  title: "Build a REST API",
  hashtag: "#rest-api",
  karma: 100,
  approval_status: "pending",
  ig: {
    id: "ig-1",
    name: "Web Development",
    code: "WEBDEV",
    category: "coder",
  },
  company_name: null,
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

describe("getSubmitterLabel", () => {
  it("falls back to Mentor (not IG Task) when source fields are missing and ig.name is present", () => {
    expect(getSubmitterLabel(baseTask)).toBe("Mentor");
    expect(getSubmitterLabel({ ...baseTask, company_name: "   " })).toBe(
      "Mentor",
    );
  });

  it("falls back to Company when source fields are missing and company_name is set", () => {
    expect(getSubmitterLabel({ ...baseTask, company_name: "Acme Corp" })).toBe(
      "Company",
    );
  });

  it("uses explicit source or submission_source when provided", () => {
    expect(getSubmitterLabel({ ...baseTask, source: "ig_lead" })).toBe(
      "IG Lead",
    );
    expect(getSubmitterLabel({ ...baseTask, submission_source: "ADMIN" })).toBe(
      "Admin",
    );
    expect(getSubmitterLabel({ ...baseTask, source: "mentor" })).toBe("Mentor");
  });

  it("uses activeSource filter when backend omits source fields", () => {
    expect(getSubmitterLabel(baseTask, "ig_lead")).toBe("IG Lead");
    expect(getSubmitterLabel(baseTask, "company")).toBe("Company");
  });

  it("ignores prototype keys on source fields", () => {
    expect(getSubmitterLabel({ ...baseTask, source: "constructor" })).toBe(
      "Mentor",
    );
    expect(getSubmitterLabel({ ...baseTask, source: "toString" })).toBe(
      "Mentor",
    );
  });
});

describe("TaskVerificationTable filter transitions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("hides previous rows and disables CSV export while loading a new source/cluster selection", async () => {
    const wrapper = createWrapper();
    fetchPendingTasksMock.mockImplementation(
      (params: { source?: string; cluster?: string }) => {
        if (params.source === "mentor") {
          return Promise.resolve({
            tasks: [baseTask],
            totalPages: 1,
            totalItems: 1,
          });
        }
        // Keep the new filter request pending so we verify stale rows aren't actionable
        return new Promise(() => {});
      },
    );

    const { rerender } = render(
      <TaskVerificationTable status="pending" source="mentor" />,
      { wrapper },
    );

    expect(await screen.findByText("Build a REST API")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Approve task" }),
    ).not.toBeDisabled();
    expect(
      screen.getByRole("button", { name: /export csv/i }),
    ).not.toBeDisabled();

    // Switch source filter -> previous rows must not stay visible or actionable
    rerender(
      <TaskVerificationTable
        status="pending"
        source="company"
        cluster="maker"
      />,
    );

    await waitFor(() =>
      expect(fetchPendingTasksMock).toHaveBeenCalledWith(
        expect.objectContaining({ source: "company", cluster: "maker" }),
      ),
    );

    expect(screen.queryByText("Build a REST API")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Approve task" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Request changes" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Reject task" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /export csv/i })).toBeDisabled();
  });
});
