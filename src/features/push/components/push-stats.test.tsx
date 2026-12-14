import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  query: {
    isLoading: false,
    isError: false,
    error: null as unknown,
    refetch: vi.fn(),
    data: undefined as unknown,
  },
}));

vi.mock("../hooks", () => ({
  usePushStats: () => mocks.query,
}));

import { PushStatsView } from "./push-stats";

describe("PushStatsView versions table", () => {
  it("shows the opened count and rate, or a dash when nothing was sent", () => {
    mocks.query.data = {
      days: 14,
      devices: { users: 10, devices: 12 },
      rows: [],
      variants: [
        { variant: "STREAK_RESCUE:a", sent: 10, opened: 4 },
        { variant: "COMEBACK:z", sent: 0, opened: 0 },
      ],
    };
    render(<PushStatsView />);
    const rowA = screen.getByText("a").closest("tr");
    expect(rowA).not.toBeNull();
    if (!rowA) return;
    expect(within(rowA).getByText("4 opened · 40%")).toBeInTheDocument();
    const rowZ = screen.getByText("z").closest("tr");
    expect(rowZ).not.toBeNull();
    if (!rowZ) return;
    expect(within(rowZ).getByText("–")).toBeInTheDocument();
  });
});

describe("PushStatsView errors", () => {
  it("shows the error with Retry instead of spinning", () => {
    mocks.query.data = undefined;
    mocks.query.isError = true;
    mocks.query.error = new Error("Server error");
    render(<PushStatsView />);
    expect(
      screen.getByText("Couldn't load delivery stats."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(mocks.query.refetch).toHaveBeenCalled();
    mocks.query.isError = false;
    mocks.query.error = null;
  });
});
