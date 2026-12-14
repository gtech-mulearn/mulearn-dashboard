import type { Metadata } from "next";
import { ADMIN_ROLES, CAPABILITIES, hasAnyRole } from "@/lib/auth";
import { requireCapability } from "@/lib/auth/server";
import { NotificationsManageClient } from "./notifications-client";

export const metadata: Metadata = {
  title: "Notifications",
  description: "Manage announcements and mobile push notifications.",
};

/**
 * Open to verified Admins and users granted the Push Notifications
 * capability, matching the backend (`capability_required`). Everyone here
 * gets announcements, pushes, delivery and the activity log; only Admins
 * change engine settings or grant access.
 */
export default async function NotificationsManagePage() {
  const user = await requireCapability(CAPABILITIES.PUSH_NOTIFICATIONS);
  return (
    <NotificationsManageClient isAdmin={hasAnyRole(user.roles, ADMIN_ROLES)} />
  );
}
