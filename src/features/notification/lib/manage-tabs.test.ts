import { describe, expect, it } from "vitest";
import {
  notificationManageTabHref,
  notificationManageTabs,
  parseNotificationManageTab,
} from "./manage-tabs";

describe("notificationManageTabs", () => {
  it("shows Access to Admins only", () => {
    expect(notificationManageTabs({ isAdmin: true })).toContain("access");
    expect(notificationManageTabs({ isAdmin: false })).not.toContain("access");
  });
});

describe("parseNotificationManageTab", () => {
  it("opens the tab named in the URL", () => {
    expect(parseNotificationManageTab("push", { isAdmin: false })).toBe("push");
    expect(parseNotificationManageTab("ACTIVITY", { isAdmin: false })).toBe(
      "activity",
    );
  });

  it("falls back to announcements for a missing or unknown tab", () => {
    expect(parseNotificationManageTab(null, { isAdmin: true })).toBe(
      "announcements",
    );
    expect(parseNotificationManageTab("nope", { isAdmin: true })).toBe(
      "announcements",
    );
  });

  it("sends a non-Admin asking for Access to the default tab", () => {
    expect(parseNotificationManageTab("access", { isAdmin: false })).toBe(
      "announcements",
    );
    expect(parseNotificationManageTab("access", { isAdmin: true })).toBe(
      "access",
    );
  });
});

describe("notificationManageTabHref", () => {
  it("keeps the default tab's URL clean", () => {
    expect(notificationManageTabHref("announcements")).toBe(
      "/dashboard/management/notifications",
    );
    expect(notificationManageTabHref("delivery")).toBe(
      "/dashboard/management/notifications?tab=delivery",
    );
  });
});
