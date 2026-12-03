import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getAllBroadcasts: vi.fn(),
  deleteAllBroadcasts: vi.fn(),
  deleteBroadcast: vi.fn(),
}));

vi.mock("@/features/notification/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/notification/api")>()),
  getAllBroadcasts: mocks.getAllBroadcasts,
  deleteAllBroadcasts: mocks.deleteAllBroadcasts,
  deleteBroadcast: mocks.deleteBroadcast,
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { AnnouncementsPanel } from "./announcements-panel";

const LIVE = "2099-01-01T00:00:00Z";
const EXPIRED = "2020-01-01T00:00:00Z";

const broadcast = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  title: `Title ${id}`,
  description: `Description ${id}`,
  target_type: "global",
  target_id: null,
  target_details: { type: "global", name: "Everyone" },
  created_by: "u1",
  created_by_name: "Fellow Fay",
  created_at: "2026-11-30T00:00:00Z",
  expires_at: LIVE,
  ...extra,
});

function renderPanel(items: unknown[]) {
  mocks.getAllBroadcasts.mockResolvedValue(items);
  mocks.deleteAllBroadcasts.mockResolvedValue(undefined);
  mocks.deleteBroadcast.mockResolvedValue(undefined);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <AnnouncementsPanel />
    </QueryClientProvider>,
  );
}

/** Radix menus open from the keyboard in jsdom. */
function openMenu(trigger: HTMLElement) {
  fireEvent.keyDown(trigger, { key: "Enter" });
}

function statusButton(name: RegExp) {
  return screen.getByRole("button", { name });
}

describe("AnnouncementsPanel", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows live announcements first and counts each status", async () => {
    renderPanel([
      broadcast("1"),
      broadcast("2"),
      broadcast("old", { expires_at: EXPIRED }),
    ]);
    expect(await screen.findByText("Title 1")).toBeInTheDocument();
    expect(screen.queryByText("Title old")).toBeNull();
    expect(statusButton(/^Live/)).toHaveAttribute("aria-pressed", "true");
    expect(statusButton(/^Live/)).toHaveTextContent("Live2");
    expect(statusButton(/^Expired/)).toHaveTextContent("Expired1");
    expect(statusButton(/^All/)).toHaveTextContent("All3");

    fireEvent.click(statusButton(/^Expired/));
    expect(screen.getByText("Title old")).toBeInTheDocument();
    expect(screen.queryByText("Title 1")).toBeNull();
  });

  describe("while the tab stays open", () => {
    afterEach(() => vi.useRealTimers());

    it("moves an announcement to Expired when it expires", async () => {
      vi.useFakeTimers({
        toFake: ["setInterval", "clearInterval", "Date"],
        shouldAdvanceTime: true,
      });
      renderPanel([
        broadcast("soon", {
          expires_at: new Date(Date.now() + 30_000).toISOString(),
        }),
      ]);
      expect(await screen.findByText("Title soon")).toBeInTheDocument();
      expect(statusButton(/^Live/)).toHaveTextContent("Live1");

      act(() => {
        vi.advanceTimersByTime(61_000);
      });
      expect(statusButton(/^Live/)).toHaveTextContent("Live0");
      expect(statusButton(/^Expired/)).toHaveTextContent("Expired1");
      expect(screen.queryByText("Title soon")).toBeNull();
    });
  });

  it("offers the expired ones when nothing is live", async () => {
    renderPanel([broadcast("old", { expires_at: EXPIRED })]);
    expect(
      await screen.findByText("Nothing live right now"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("1 expired announcement is hidden."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show expired" }));
    expect(screen.getByText("Title old")).toBeInTheDocument();
  });

  it("searches title, audience and creator, and clears back", async () => {
    renderPanel([
      broadcast("1", { title: "Hackathon week" }),
      broadcast("2", {
        target_type: "campus",
        target_details: { type: "campus", name: "Marian Engineering College" },
      }),
    ]);
    const search = await screen.findByRole("searchbox", {
      name: "Search announcements",
    });
    fireEvent.change(search, { target: { value: "marian" } });
    expect(screen.getByText("Title 2")).toBeInTheDocument();
    expect(screen.queryByText("Hackathon week")).toBeNull();

    fireEvent.change(search, { target: { value: "nothing like this" } });
    expect(screen.getByText("No announcements match")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByText("Hackathon week")).toBeInTheDocument();
    expect(search).toHaveValue("");
  });

  it("points to matches in the other status", async () => {
    renderPanel([
      broadcast("1"),
      broadcast("old", { title: "Old hackathon", expires_at: EXPIRED }),
    ]);
    fireEvent.change(
      await screen.findByRole("searchbox", { name: "Search announcements" }),
      { target: { value: "hackathon" } },
    );
    expect(screen.getByText("1 expired one matches.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show all" }));
    expect(screen.getByText("Old hackathon")).toBeInTheDocument();
  });

  it("pages 20 at a time", async () => {
    renderPanel(Array.from({ length: 25 }, (_, i) => broadcast(String(i + 1))));
    expect(await screen.findByText("1–20 of 25")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Prev" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("21–25 of 25")).toBeInTheDocument();
    expect(screen.getByText("Title 25")).toBeInTheDocument();
    expect(screen.queryByText("Title 1")).toBeNull();
  });

  it("shows the source label under the title, at every width", async () => {
    renderPanel([broadcast("1", { source: "learning_circle" })]);
    const label = await screen.findByText("Learning circle");
    const cell = label.closest("td");
    expect(cell).toHaveTextContent("Title 1");
    expect(cell?.className).not.toContain("hidden");
  });

  it("opens an announcement's details from its row", async () => {
    renderPanel([
      broadcast("1", {
        url: "https://mulearn.org/events",
        target_type: "campus",
        target_details: { type: "campus", name: "TKM College of Engineering" },
      }),
    ]);
    fireEvent.click(await screen.findByRole("row", { name: "Open Title 1" }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("Title 1")).toBeInTheDocument();
    expect(within(sheet).getByText("Description 1")).toBeInTheDocument();
    expect(within(sheet).getByText("Live")).toBeInTheDocument();
    expect(
      within(sheet).getByRole("link", { name: "https://mulearn.org/events" }),
    ).toHaveAttribute("target", "_blank");
    expect(
      within(sheet).getAllByText(/TKM College of Engineering/).length,
    ).toBeGreaterThan(0);
  });

  it("deletes from the details sheet only after confirming", async () => {
    renderPanel([broadcast("1"), broadcast("2")]);
    fireEvent.click(await screen.findByRole("row", { name: "Open Title 1" }));
    const sheet = await screen.findByRole("dialog");
    fireEvent.click(within(sheet).getByRole("button", { name: "Delete" }));
    const confirm = await screen.findByTestId("confirm-dialog");
    expect(confirm).toHaveTextContent("Delete this announcement?");
    expect(mocks.deleteBroadcast).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("confirm-dialog-confirm"));
    await waitFor(() => expect(mocks.deleteBroadcast).toHaveBeenCalledTimes(1));
    expect(mocks.deleteBroadcast.mock.calls[0][0]).toBe("1");
  });

  it("asks before deleting one from the row menu, and cancel keeps it", async () => {
    renderPanel([broadcast("1"), broadcast("2")]);
    openMenu(
      await screen.findByRole("button", { name: "Actions for Title 1" }),
    );
    fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    expect(await screen.findByTestId("confirm-dialog")).toHaveTextContent(
      "Delete this announcement?",
    );
    fireEvent.click(screen.getByTestId("confirm-dialog-cancel"));
    await waitFor(() =>
      expect(screen.queryByTestId("confirm-dialog")).not.toBeInTheDocument(),
    );
    expect(mocks.deleteBroadcast).not.toHaveBeenCalled();
    // The row menu doesn't open the details sheet underneath.
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("asks before deleting all, naming the count", async () => {
    renderPanel([
      broadcast("1"),
      broadcast("2"),
      broadcast("3", { expires_at: EXPIRED }),
    ]);
    openMenu(await screen.findByRole("button", { name: "More actions" }));
    fireEvent.click(
      await screen.findByRole("menuitem", {
        name: /delete all announcements/i,
      }),
    );
    const dialog = await screen.findByTestId("confirm-dialog");
    expect(dialog).toHaveTextContent("Delete all 3 announcements?");
    expect(dialog).toHaveTextContent(
      "This includes ones the system created for learning circles, projects and events.",
    );
    expect(mocks.deleteAllBroadcasts).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("confirm-dialog-confirm"));
    await waitFor(() =>
      expect(mocks.deleteAllBroadcasts).toHaveBeenCalledTimes(1),
    );
  });

  it("uses the singular when one announcement is left", async () => {
    renderPanel([broadcast("1")]);
    openMenu(await screen.findByRole("button", { name: "More actions" }));
    fireEvent.click(
      await screen.findByRole("menuitem", {
        name: /delete all announcements/i,
      }),
    );
    expect(await screen.findByTestId("confirm-dialog")).toHaveTextContent(
      "Delete all 1 announcement?",
    );
  });

  it("invites the first announcement when there are none", async () => {
    renderPanel([]);
    expect(await screen.findByText("No announcements yet")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "More actions" })).toBeNull();
  });

  it("shows the backend message with Retry when the list fails", async () => {
    mocks.getAllBroadcasts.mockRejectedValue(new Error("Role not verified"));
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <AnnouncementsPanel />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Role not verified")).toBeInTheDocument();
    expect(screen.queryByText("No announcements yet")).toBeNull();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});
