import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  access: {} as Record<string, unknown>,
  search: {} as Record<string, unknown>,
  grant: vi.fn(),
}));

vi.mock("../hooks", () => ({
  useDynamicUsers: () => mocks.access,
  useCapabilityUserSearch: () => mocks.search,
  useCreateDynamicUser: () => ({ mutate: mocks.grant, isPending: false }),
  useDeleteDynamicUser: () => ({ mutate: vi.fn(), isPending: false }),
}));

import { CapabilityAccessCard } from "./capability-access-card";

const match = { muid: "ana@mulearn", full_name: "Ana" };

function typeSearch(text: string) {
  vi.useFakeTimers();
  fireEvent.change(screen.getByPlaceholderText(/search users/i), {
    target: { value: text },
  });
  vi.advanceTimersByTime(300);
  vi.useRealTimers();
}

describe("CapabilityAccessCard", () => {
  beforeEach(() => {
    mocks.grant.mockClear();
    mocks.access = {
      data: [],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };
    mocks.search = {
      data: [match],
      isFetching: false,
      isError: false,
      isSuccess: true,
      refetch: vi.fn(),
    };
  });

  it("lists matches and grants access", async () => {
    render(<CapabilityAccessCard type="Push Notifications" />);
    typeSearch("ana");
    fireEvent.click(await screen.findByRole("button", { name: /grant/i }));
    expect(mocks.grant).toHaveBeenCalledWith(
      { type: "Push Notifications", user: "ana@mulearn" },
      expect.anything(),
    );
  });

  it("shows a failed search as an error, not as no matches", async () => {
    mocks.search = {
      data: undefined,
      isFetching: false,
      isError: true,
      isSuccess: false,
      error: new Error("Server error"),
      refetch: vi.fn(),
    };
    render(<CapabilityAccessCard type="Push Notifications" />);
    typeSearch("ana");
    expect(
      await screen.findByText("Couldn't search users."),
    ).toBeInTheDocument();
    expect(screen.queryByText("No matching users found.")).toBeNull();
  });

  it("shows a failed access list as an error and holds off granting", async () => {
    mocks.access = {
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error("Server error"),
      refetch: vi.fn(),
    };
    render(<CapabilityAccessCard type="Push Notifications" />);
    expect(
      screen.getByText("Couldn't load who has access."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Only Admins currently have access/)).toBeNull();
    typeSearch("ana");
    expect(
      await screen.findByRole("button", { name: /grant/i }),
    ).toBeDisabled();
  });
});
