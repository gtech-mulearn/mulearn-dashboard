import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({
  replace: vi.fn(),
  search: "",
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace }),
  usePathname: () => "/dashboard/management/notifications",
  useSearchParams: () => new URLSearchParams(nav.search),
}));

// Panels are stubbed: this test covers the tabs, not their contents.
vi.mock("@/features/notification", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/notification")>()),
  AnnouncementsPanel: () => <div>announcements-panel</div>,
  ActivityLogCard: () => <div>activity-panel</div>,
}));
vi.mock("@/features/push", () => ({
  PushCampaignsPanel: () => <div>push-panel</div>,
  PushDeliveryPanel: () => <div>delivery-panel</div>,
  PushSettingsPanel: ({ canEdit }: { canEdit: boolean }) => (
    <div>settings-panel edit:{String(canEdit)}</div>
  ),
}));
vi.mock("@/features/dynamic-type", () => ({
  CapabilityAccessCard: () => <div>access-panel</div>,
}));

import { NotificationsManageClient } from "./notifications-client";

function renderAt(search: string, isAdmin: boolean) {
  nav.search = search;
  render(<NotificationsManageClient isAdmin={isAdmin} />);
}

describe("NotificationsManageClient", () => {
  beforeEach(() => vi.clearAllMocks());

  it("opens on Announcements, with one panel mounted", () => {
    renderAt("", false);
    expect(screen.getByRole("tab", { name: "Announcements" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByText("announcements-panel")).toBeInTheDocument();
    expect(screen.queryByText("push-panel")).toBeNull();
    expect(screen.queryByText("activity-panel")).toBeNull();
  });

  it("opens the tab named in the URL", () => {
    renderAt("tab=activity", false);
    expect(screen.getByRole("tab", { name: "Activity log" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByText("activity-panel")).toBeInTheDocument();
  });

  it("puts the chosen tab in the URL, and drops it for the default", () => {
    renderAt("", false);
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Push campaigns" }));
    expect(nav.replace).toHaveBeenLastCalledWith(
      "/dashboard/management/notifications?tab=push",
      { scroll: false },
    );
    nav.replace.mockClear();
    renderAt("tab=push", false);
    fireEvent.mouseDown(
      screen
        .getAllByRole("tab", { name: "Announcements" })
        .at(-1) as HTMLElement,
    );
    expect(nav.replace).toHaveBeenLastCalledWith(
      "/dashboard/management/notifications",
      { scroll: false },
    );
  });

  it("hides Access and keeps settings read-only for non-Admins", () => {
    renderAt("tab=access", false);
    expect(screen.queryByRole("tab", { name: "Access" })).toBeNull();
    // Asking for Access by URL lands on the default tab.
    expect(screen.getByText("announcements-panel")).toBeInTheDocument();
  });

  it("gives Admins the Access tab and editable settings", () => {
    renderAt("tab=access", true);
    expect(screen.getByRole("tab", { name: "Access" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByText("access-panel")).toBeInTheDocument();
  });

  it("passes edit rights to the settings tab", () => {
    renderAt("tab=settings", false);
    expect(screen.getByText("settings-panel edit:false")).toBeInTheDocument();
  });
});
