import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ roles: [] as string[] }));

vi.mock("@/lib/auth/server", () => ({
  requireCapability: async () => ({
    roles: mocks.roles,
    dynamic_type: ["Push Notifications"],
  }),
}));
// The cards are stubbed: this test covers who sees what, not the cards.
vi.mock("@/features/notification", () => ({
  NotificationManageCard: () => <div>announcements-card</div>,
  ActivityLogCard: () => <div>activity-log-card</div>,
}));
vi.mock("@/features/push", () => ({
  PushAdminCard: ({
    canEditSettings,
    canManageAccess,
  }: {
    canEditSettings: boolean;
    canManageAccess: boolean;
  }) => (
    <div>
      push-card settings:{String(canEditSettings)} access:
      {String(canManageAccess)}
    </div>
  ),
}));

import NotificationsManagePage from "./page";

async function renderAs(roles: string[]) {
  mocks.roles = roles;
  render(await NotificationsManagePage());
}

describe("NotificationsManagePage", () => {
  it("gives a granted user announcements, pushes and the activity log", async () => {
    await renderAs(["Student"]);
    expect(screen.getByText("announcements-card")).toBeInTheDocument();
    expect(screen.getByText("activity-log-card")).toBeInTheDocument();
    expect(
      screen.getByText(/push-card settings:false access:\s*false/),
    ).toBeInTheDocument();
  });

  it("lets only Admins change engine settings and grant access", async () => {
    await renderAs(["Admins"]);
    expect(
      screen.getByText(/push-card settings:true access:\s*true/),
    ).toBeInTheDocument();
  });
});
