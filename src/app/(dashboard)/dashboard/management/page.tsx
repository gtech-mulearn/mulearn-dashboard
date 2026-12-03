import {
  ArrowRight,
  Bell,
  BookOpen,
  Building,
  Home,
  ListTodo,
  type LucideIcon,
  Settings2,
  ShieldCheck,
  Trophy,
  User,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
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
import { hasCapability, requireAuth } from "@/lib/auth/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Management",
  description:
    "Manage users, organizations, community settings, and system configurations.",
};

interface ManagementItem {
  icon: LucideIcon;
  title: string;
  description: string;
  path: string;
  color?: string;
  roles: readonly string[];
  capability?: string;
}

const MANAGEMENT_ITEMS: ManagementItem[] = [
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
    roles: [ROLES.ADMIN, ROLES.COMPANY],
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

export default async function ManagementPage() {
  const user = await requireAuth();

  const visibleItems = MANAGEMENT_ITEMS.filter(
    (item) =>
      (item.capability && hasCapability(user, item.capability)) ||
      hasAnyRole(user.roles, item.roles),
  );

  if (visibleItems.length === 0) {
    redirect("/dashboard?unauthorized=true");
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Management</h1>
        <p className="text-muted-foreground">
          Manage users, organizations, community settings, and system
          configurations.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {visibleItems.map((item) => (
          <Link
            key={item.path}
            href={item.path}
            className="group relative flex flex-col justify-between overflow-hidden rounded-xl border bg-card p-6 shadow-sm transition-all hover:shadow-md hover:ring-2 hover:ring-primary/20"
          >
            <div className="space-y-4">
              <div
                className={cn(
                  "flex h-12 w-12 items-center justify-center rounded-lg transition-colors group-hover:bg-primary group-hover:text-primary-foreground",
                  item.color || "bg-primary/10 text-primary",
                )}
              >
                <item.icon className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-semibold tracking-tight">{item.title}</h3>
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {item.description}
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center text-xs font-medium text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
              <span>Open Module</span>
              <ArrowRight className="ml-1 h-3 w-3 transition-transform group-hover:translate-x-1" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
