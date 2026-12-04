import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ roles: [] as string[] }));

vi.mock("@/lib/auth/server", () => ({
  requireRole: async () => ({ roles: mocks.roles }),
}));
// The items are stubbed: this test covers who sees which setting.
vi.mock("@/features/grit-meter", () => ({
  GritMeterItem: () => <div>grit-meter-item</div>,
}));
vi.mock("@/features/app-version", () => ({
  AppVersionItem: () => <div>app-version-item</div>,
}));

import FeaturesPage from "./page";

async function renderAs(roles: string[]) {
  mocks.roles = roles;
  render(await FeaturesPage());
}

describe("FeaturesPage", () => {
  it("gives Admins the mobile app versions", async () => {
    await renderAs(["Admins"]);
    expect(screen.getByText("grit-meter-item")).toBeInTheDocument();
    expect(screen.getByText("app-version-item")).toBeInTheDocument();
  });

  it.each([
    ["Fellow"],
    ["Associate"],
  ])("hides the mobile app versions from a %s", async (role) => {
    await renderAs([role]);
    expect(screen.getByText("grit-meter-item")).toBeInTheDocument();
    expect(screen.queryByText("app-version-item")).toBeNull();
    expect(screen.queryByText("Mobile app")).toBeNull();
  });
});
