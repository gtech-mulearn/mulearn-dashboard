import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useNavigationGuard } from "./use-navigation-guard";

const onClick = vi.fn((e: { preventDefault: () => void }) =>
  e.preventDefault(),
);

function Page({ dirty }: { dirty: boolean }) {
  useNavigationGuard(dirty);
  return (
    <>
      <a href="/elsewhere" onClick={onClick}>
        In app
      </a>
      <a href="/elsewhere" target="_blank" rel="noreferrer" onClick={onClick}>
        New tab
      </a>
    </>
  );
}

afterEach(() => {
  cleanup();
  onClick.mockClear();
  vi.restoreAllMocks();
});

it("asks before following a link in the app, and stays on Cancel", () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  render(<Page dirty />);
  fireEvent.click(screen.getByText("In app"));
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(onClick).not.toHaveBeenCalled();

  confirm.mockReturnValue(true);
  fireEvent.click(screen.getByText("In app"));
  expect(onClick).toHaveBeenCalledTimes(1);
});

it("doesn't ask for a new tab or when nothing changed", () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  const { rerender } = render(<Page dirty />);
  fireEvent.click(screen.getByText("New tab"));
  rerender(<Page dirty={false} />);
  fireEvent.click(screen.getByText("In app"));
  expect(confirm).not.toHaveBeenCalled();
  expect(onClick).toHaveBeenCalledTimes(2);
});
