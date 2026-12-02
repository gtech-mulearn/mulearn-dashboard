import type { Metadata } from "next";
import { ActivityLogCard } from "@/features/notification/components/manage/activity-log-card";
import { NotificationManageCard } from "@/features/notification/components/manage/notification-manage-card";
import { PushAdminCard } from "@/features/push/components/push-admin-card";
import { ADMIN_ROLES, CAPABILITIES, hasAnyRole } from "@/lib/auth";
import { requireCapability } from "@/lib/auth/server";

export const metadata: Metadata = {
  title: "Notifications",
  description: "Manage broadcast and mobile push notifications.",
};

export default async function NotificationsManagePage() {
  const user = await requireCapability(CAPABILITIES.PUSH_NOTIFICATIONS);
  const isAdmin = hasAnyRole(user.roles, ADMIN_ROLES);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Notifications</h1>
        <p className="text-muted-foreground text-sm mt-1">
          {isAdmin
            ? "Announcements in the app, and pushes to learners' phones."
            : "Campaigns, test pushes and delivery stats for learners' phones."}
        </p>
      </div>
      {isAdmin && <NotificationManageCard />}
      <PushAdminCard canEditSettings={isAdmin} canManageAccess={isAdmin} />
      {isAdmin && <ActivityLogCard />}
    </div>
  );
}
