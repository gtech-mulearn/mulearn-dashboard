import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ roles: [] as string[] }));

vi.mock("@/lib/auth/server", () => ({
  requireCapability: async () => ({
    roles: mocks.roles,
    dynamic_type: ["Push Notifications"],
  }),
}));
// The client is stubbed: this test covers who gets Admin powers.
vi.mock("./notifications-client", () => ({
  NotificationsManageClient: ({ isAdmin }: { isAdmin: boolean }) => (
    <div>client admin:{String(isAdmin)}</div>
  ),
}));

import NotificationsManagePage from "./page";

async function renderAs(roles: string[]) {
  mocks.roles = roles;
  render(await NotificationsManagePage());
}

describe("NotificationsManagePage", () => {
  it("opens the page to a granted user without Admin powers", async () => {
    await renderAs(["Student"]);
    expect(screen.getByText("client admin:false")).toBeInTheDocument();
  });

  it("gives Admins settings and access", async () => {
    await renderAs(["Admins"]);
    expect(screen.getByText("client admin:true")).toBeInTheDocument();
  });
});
