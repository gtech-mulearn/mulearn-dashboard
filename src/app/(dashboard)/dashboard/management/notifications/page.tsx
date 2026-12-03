import type { Metadata } from "next";
import {
  ActivityLogCard,
  NotificationManageCard,
} from "@/features/notification";
import { PushAdminCard } from "@/features/push";
import { ADMIN_ROLES, CAPABILITIES, hasAnyRole } from "@/lib/auth";
import { requireCapability } from "@/lib/auth/server";

export const metadata: Metadata = {
  title: "Notifications",
  description: "Manage broadcast and mobile push notifications.",
};

/**
 * Open to verified Admins and users granted the Push Notifications
 * capability, matching the backend (`capability_required`). Everyone here
 * gets announcements, pushes and the activity log; only Admins change
 * engine settings or grant access.
 */
export default async function NotificationsManagePage() {
  const user = await requireCapability(CAPABILITIES.PUSH_NOTIFICATIONS);
  const isAdmin = hasAnyRole(user.roles, ADMIN_ROLES);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Notifications</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Announcements in the app, and pushes to learners&apos; phones.
        </p>
      </div>
      <NotificationManageCard />
      <PushAdminCard canEditSettings={isAdmin} canManageAccess={isAdmin} />
      <ActivityLogCard />
    </div>
  );
}
