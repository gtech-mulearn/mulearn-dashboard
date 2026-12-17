import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { useInterestGroupsList, refetch } = vi.hoisted(() => ({
  useInterestGroupsList: vi.fn(),
  refetch: vi.fn(),
}));
vi.mock("@/features/home/hooks", () => ({ useInterestGroupsList }));

import { PreferredIgSelect } from "./preferred-ig-select";

const loaded = { data: [{ id: "a", name: "Alpha" }], isLoadingError: false };

describe("PreferredIgSelect", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows a saved inactive IG and lets it be removed", () => {
    useInterestGroupsList.mockReturnValue(loaded);
    const onChange = vi.fn();
    render(
      <PreferredIgSelect
        value={["a", "old"]}
        onChange={onChange}
        savedIgs={[{ id: "old", status: "inactive" }]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove Inactive IG" }));
    expect(onChange).toHaveBeenCalledWith(["a"]);
  });

  it("does not call an active IG inactive when the list is behind", () => {
    useInterestGroupsList.mockReturnValue(loaded);
    render(
      <PreferredIgSelect
        value={["new"]}
        onChange={vi.fn()}
        savedIgs={[{ id: "new", status: "active" }]}
      />,
    );
    expect(screen.getByText("Unavailable IG")).toBeTruthy();
  });

  it("shows a deleted IG as unavailable", () => {
    useInterestGroupsList.mockReturnValue(loaded);
    render(<PreferredIgSelect value={["gone"]} onChange={vi.fn()} />);
    expect(screen.getByText("Unavailable IG")).toBeTruthy();
  });

  it("does not call saved IGs unavailable while the list is loading", () => {
    useInterestGroupsList.mockReturnValue({
      data: undefined,
      isLoadingError: false,
    });
    render(<PreferredIgSelect value={["a"]} onChange={vi.fn()} />);
    expect(screen.queryByText("Unavailable IG")).toBeNull();
  });

  it("shows an error with Retry when the list fails to load", () => {
    useInterestGroupsList.mockReturnValue({
      data: undefined,
      error: new Error("boom"),
      isLoadingError: true,
      refetch,
    });
    render(<PreferredIgSelect value={["a"]} onChange={vi.fn()} />);
    expect(screen.getByRole("alert")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(refetch).toHaveBeenCalled();
  });
});
