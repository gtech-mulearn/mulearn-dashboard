/**
 * Management hub modules
 *
 * 📍 src/lib/management-items.ts
 *
 * Single source for the modules listed on /dashboard/management and in the
 * sidebar's inline hub dropdown. Visibility = capability OR role, the same
 * rule on server (page) and client (sidebar).
 */

import {
  Bell,
  BookOpen,
  Building,
  GraduationCap,
  Home,
  ListTodo,
  type LucideIcon,
  Settings2,
  ShieldCheck,
  Trophy,
  User,
  Users,
} from "lucide-react";
import { CAPABILITIES } from "@/lib/auth/capabilities";
import { hasAnyRole } from "@/lib/auth/permissions";
import {
  ADMIN_ROLES,
  COMMUNITY_SETTINGS_HUB_ROLES,
  MANAGEMENT_ROLES,
  ROLES,
  SYSTEM_CONFIG_HUB_ROLES,
  USER_MANAGEMENT_HUB_ROLES,
} from "@/lib/auth/roles";

export interface ManagementItem {
  icon: LucideIcon;
  title: string;
  description: string;
  path: string;
  color: string;
  roles: readonly string[];
  capability?: string;
}

export const MANAGEMENT_ITEMS: readonly ManagementItem[] = [
  {
    icon: User,
    title: "User Management",
    description:
      "Manage users, role permissions, interns, and role verification.",
    path: "/dashboard/management/user-management",
    color: "bg-chart-1/10 text-chart-1",
    roles: USER_MANAGEMENT_HUB_ROLES,
  },
  {
    icon: ShieldCheck,
    title: "Verification Portal",
    description: "Verify roles, tasks, sessions, orgs, companies, and mentors.",
    path: "/dashboard/management/verification",
    color: "bg-chart-2/10 text-chart-2",
    roles: ADMIN_ROLES,
  },
  {
    icon: Trophy,
    title: "Manage Achievements",
    description:
      "Configure achievements, rules, simulation, logs, and manual/bulk operations.",
    path: "/dashboard/management/manage-achievements",
    color: "bg-chart-4/10 text-chart-4",
    roles: ADMIN_ROLES,
  },
  {
    icon: ListTodo,
    title: "Task Hub",
    description:
      "Manage task lists, create tasks, types, imports, and verification.",
    path: "/dashboard/management/tasks",
    color: "bg-primary/10 text-primary",
    roles: ADMIN_ROLES,
  },
  {
    icon: BookOpen,
    title: "Problem Statements",
    description:
      "Create and manage problem statements, view submissions, and candidates.",
    path: "/dashboard/manage-problem-statements",
    color: "bg-chart-3/10 text-chart-3",
    // Company reaches this from its own sidebar entry; it has no hub access.
    roles: [ROLES.ADMIN],
  },
  {
    icon: GraduationCap,
    title: "Campus Score",
    description:
      "Review campus submissions, publish volunteer tasks, and see the activity log.",
    path: "/dashboard/management/campus-score",
    color: "bg-chart-2/10 text-chart-2",
    roles: ADMIN_ROLES,
  },
  {
    icon: Building,
    title: "Organization Hub",
    description:
      "Manage organizations, affiliations, departments, transfers, and verifications.",
    path: "/dashboard/management/organizations",
    color: "bg-chart-1/10 text-chart-1",
    roles: MANAGEMENT_ROLES,
  },
  {
    icon: Users,
    title: "Community Settings",
    description:
      "Configure interest groups, college levels, locations, channels, and Discord moderation.",
    path: "/dashboard/management/community",
    color: "bg-chart-3/10 text-chart-3",
    roles: COMMUNITY_SETTINGS_HUB_ROLES,
  },
  {
    icon: Settings2,
    title: "System & Configurations",
    description:
      "Manage karma point vouchers, error log reports, and dynamic types.",
    path: "/dashboard/management/system",
    color: "bg-chart-5/10 text-chart-5",
    roles: SYSTEM_CONFIG_HUB_ROLES,
  },
  {
    icon: Home,
    title: "Homepage",
    description: "Manage content sections shown on the public homepage.",
    path: "/dashboard/management/homepage",
    color: "bg-chart-2/10 text-chart-2",
    roles: MANAGEMENT_ROLES,
  },
  {
    icon: Bell,
    title: "Notifications",
    description:
      "Send announcements and mobile pushes, and see who changed what.",
    path: "/dashboard/management/notifications",
    color: "bg-chart-5/10 text-chart-5",
    roles: ADMIN_ROLES,
    capability: CAPABILITIES.PUSH_NOTIFICATIONS,
  },
];

/** Modules this user may open. `hasCapability` differs on server vs client. */
export function getVisibleManagementItems(
  roles: readonly string[],
  hasCapability: (capability: string) => boolean,
): ManagementItem[] {
  return MANAGEMENT_ITEMS.filter(
    (item) =>
      (item.capability && hasCapability(item.capability)) ||
      hasAnyRole(roles, item.roles),
  );
}
