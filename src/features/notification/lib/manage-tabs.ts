/**
 * Tabs of the Notifications management page.
 *
 * 📍 src/features/notification/lib/manage-tabs.ts
 *
 * The active tab lives only in the URL (?tab=), so a link or the back
 * button opens the same tab. Access is Admin-only: anyone else asking for
 * it lands on the default tab.
 */

export const NOTIFICATION_MANAGE_TABS = [
  "announcements",
  "push",
  "delivery",
  "activity",
  "settings",
  "access",
] as const;

export type NotificationManageTab = (typeof NOTIFICATION_MANAGE_TABS)[number];

export const NOTIFICATION_MANAGE_TAB_LABELS: Record<
  NotificationManageTab,
  string
> = {
  announcements: "Announcements",
  push: "Push campaigns",
  delivery: "Delivery",
  activity: "Activity log",
  settings: "Settings",
  access: "Access",
};

const ADMIN_ONLY_TABS: readonly NotificationManageTab[] = ["access"];
const DEFAULT_TAB: NotificationManageTab = "announcements";
export const NOTIFICATION_MANAGE_PATH = "/dashboard/management/notifications";

export function notificationManageTabs({
  isAdmin,
}: {
  isAdmin: boolean;
}): NotificationManageTab[] {
  return NOTIFICATION_MANAGE_TABS.filter(
    (tab) => isAdmin || !ADMIN_ONLY_TABS.includes(tab),
  );
}

export function parseNotificationManageTab(
  value: string | null | undefined,
  { isAdmin }: { isAdmin: boolean },
): NotificationManageTab {
  const normalized = (value ?? "").toLowerCase();
  const tab = notificationManageTabs({ isAdmin }).find((t) => t === normalized);
  return tab ?? DEFAULT_TAB;
}

export function notificationManageTabHref(tab: NotificationManageTab): string {
  return tab === DEFAULT_TAB
    ? NOTIFICATION_MANAGE_PATH
    : `${NOTIFICATION_MANAGE_PATH}?tab=${tab}`;
}
