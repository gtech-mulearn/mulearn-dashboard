/**
 * Navigation Configuration
 *
 * 📍 src/lib/nav-config.ts
 *
 * Single source of truth for all sidebar navigation items.
 * Each item declares its visibility rules via `permission` or `roles`.
 * Items without either are visible to all authenticated users.
 *
 * To add a new nav item:
 *   1. Add an entry here with the appropriate section and permission/roles
 *   2. Done — the sidebar picks it up automatically
 */

import type { LucideIcon } from "lucide-react";
import {
  Bell,
  BookOpen,
  Briefcase,
  Calendar,
  CalendarDays,
  ClipboardCheck,
  FileText,
  Folder,
  Globe,
  Handshake,
  HeartHandshake,
  Home,
  Layers,
  LayoutDashboard,
  LineChart,
  Link,
  Map as MapIcon,
  MapPin,
  Radio,
  Rocket,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Trophy,
  User,
  UserCheck,
  Users,
  Zap,
} from "lucide-react";
import { CAPABILITIES } from "@/lib/auth/capabilities";
import {
  COMPANY_CAPABILITIES,
  type CompanyAccessRole,
  canOpenCompanyPage,
} from "@/lib/auth/company-access";
import type { Permission } from "@/lib/auth/permissions";
import {
  ADMIN_ROLES,
  ASSOCIATE_MANAGEMENT_ROLES,
  CAMPUS_MANAGEMENT_ROLES,
  CAMPUS_SCORE_LEAD_ROLES,
  DISTRICT_ROLES,
  hasIgClusterLeadRole,
  hasIgLeadRole,
  IG_ROLES,
  MANAGEMENT_HUB_ROLES,
  MANAGEMENT_ROLES,
  ROLES,
  ZONAL_ROLES,
} from "@/lib/auth/roles";

// ─── Types ──────────────────────────────────────────────────

export type NavSection = "main" | "management" | "bottom";

/** Workspace a management item belongs to (sidebar dropdowns, in this order). */
export type NavGroupId = "platform" | "regions" | "mentoring" | "company";

export const NAV_GROUPS: readonly { id: NavGroupId; label: string }[] = [
  { id: "platform", label: "Management" },
  { id: "regions", label: "Campus & Regions" },
  { id: "mentoring", label: "Mentoring" },
  { id: "company", label: "Company" },
];

/** Sub-label inside the company workspace. */
export type NavSubgroupId = "operations" | "insights";

export const NAV_SUBGROUP_LABELS: Record<NavSubgroupId, string> = {
  operations: "Operations",
  insights: "Insights & partners",
};

export interface DynamicNavContext {
  isMentorVerified?: boolean;
  /** Owner, co-admin or company mentor of a company (release 1.91). */
  companyAccess?: CompanyAccessRole | null;
  /** Dynamic management capabilities granted to the current user. */
  dynamicTypes?: readonly string[];
}

export interface NavItem {
  /** Unique identifier for the item */
  id: string;
  /** Display label */
  title: string;
  /** Route path */
  href: string;
  /** Lucide icon component */
  icon: LucideIcon;
  /** Section this item belongs to */
  section: NavSection;
  /** Workspace dropdown (management section only) */
  group?: NavGroupId;
  /** Sub-label inside the workspace (company items only) */
  subgroup?: NavSubgroupId;
  /**
   * Permission key from PERMISSIONS map.
   * If set, item is only visible to users who satisfy this permission.
   */
  permission?: Permission;
  /**
   * Direct role check (fallback when no single permission fits).
   * If set, item is visible to users who have any of these roles.
   */
  roles?: readonly string[];
  /**
   * Dynamic check for roles that can't be expressed as static strings
   * (e.g. "{igCode} IGLead"), or for checking additional state.
   * Evaluated after or alongside `roles` check.
   */
  dynamicCheck?: (
    userRoles: readonly string[],
    context: DynamicNavContext,
  ) => boolean;
  /**
   * Optional override for the actual link destination.
   * Use when the link needs query params but active-state matching
   * should use the bare pathname (href).
   */
  linkHref?: string;
}

/**
 * A company page entry. Only the owner holds the Company role, so these are
 * shown by company relationship instead, using the same table as the page
 * gate (canOpenCompanyPage).
 */
function companyPage(
  item: Omit<NavItem, "section" | "roles" | "dynamicCheck">,
): NavItem {
  return {
    ...item,
    section: "management",
    group: "company",
    dynamicCheck: (_, context) =>
      canOpenCompanyPage(item.href, context.companyAccess ?? null),
  };
}

/**
 * A capability-gated management page: visible to Admins and to any user
 * granted `capability` in Dynamic Management (`dynamic_type`).
 */
function capabilityPage(
  item: Omit<NavItem, "section" | "roles" | "dynamicCheck">,
  capability: string,
): NavItem {
  return {
    ...item,
    section: "management",
    group: "platform",
    dynamicCheck: (roles, context) =>
      ADMIN_ROLES.some((r) => roles.includes(r)) ||
      (context.dynamicTypes?.includes(capability) ?? false),
  };
}

/** Company entries the sidebar locks until an owner's company is verified. */
export function isCompanyFeatureItem(item: NavItem): boolean {
  return item.id === "talent-pool" || item.id.startsWith("company-");
}

export interface NavGroup {
  id: NavGroupId;
  label: string;
  items: NavItem[];
}

/** Row order inside a workspace; ids not listed keep their NAV_ITEMS order, last. */
const GROUP_ROW_ORDER: Partial<Record<NavGroupId, readonly string[]>> = {
  platform: [
    "management",
    "admin-problem-statements",
    "notifications-manage",
    "url-shortener",
    "weekly-twitches-manage",
    "manage-events",
    "collaboration-invites",
    "interest-groups-manage",
    "ig-tasks",
    "cluster-task-verification",
    "campus-score-review",
  ],
};

/** Management items bucketed into workspaces, in order; empty ones dropped. */
export function groupManagementItems(items: readonly NavItem[]): NavGroup[] {
  return NAV_GROUPS.map(({ id, label }) => {
    const order = GROUP_ROW_ORDER[id] ?? [];
    const rank = (item: NavItem) => {
      const index = order.indexOf(item.id);
      return index === -1 ? order.length : index;
    };
    return {
      id,
      label,
      // Array.sort is stable, so unlisted rows keep their original order.
      items: items
        .filter((item) => item.group === id)
        .sort((a, b) => rank(a) - rank(b)),
    };
  }).filter((group) => group.items.length > 0);
}

/**
 * Which workspace starts open when there are several. Staff (anyone who sees
 * the Management hub row) start in Management; everyone else starts in their
 * own role workspace, with the shared Management tools one click away.
 */
export function defaultOpenGroup(
  groups: readonly NavGroup[],
): NavGroupId | undefined {
  const hasHub = groups.some((group) =>
    group.items.some((item) => item.id === "management"),
  );
  if (hasHub) return "platform";
  return (groups.find((group) => group.id !== "platform") ?? groups[0])?.id;
}

/**
 * A lone workspace renders expanded with no chevron; with two or more, each
 * workspace is a dropdown (all start open).
 */
export function shouldExpandAll(groups: readonly NavGroup[]): boolean {
  return groups.length <= 1;
}

/** Mentor entries the sidebar locks until the mentor application is approved. */
export function isMentorFeatureItem(item: NavItem): boolean {
  return item.id === "mentor-sessions" || item.id === "mentor-task-requests";
}

// ─── Navigation Items ───────────────────────────────────────

export const NAV_ITEMS: readonly NavItem[] = [
  // ── Main Section (all authenticated users) ────────────────
  {
    id: "home",
    title: "Home",
    href: "/dashboard",
    icon: Home,
    section: "main",
  },
  {
    id: "profile",
    title: "Profile",
    href: "/dashboard/profile",
    icon: User,
    section: "main",
  },
  {
    id: "mujourney",
    title: "μJourney",
    href: "/dashboard/mujourney",
    icon: MapIcon,
    section: "main",
    dynamicCheck: (roles) => !roles.some((r) => r === ROLES.COMPANY),
  },
  {
    id: "interest-groups",
    title: "Interest Groups",
    href: "/dashboard/interest-groups",
    icon: Users,
    section: "main",
  },
  {
    id: "learning-circle",
    title: "Learning Circle",
    href: "/dashboard/learning-circle",
    icon: BookOpen,
    section: "main",
    dynamicCheck: (roles) => !roles.some((r) => r === ROLES.COMPANY),
  },
  {
    id: "search",
    title: "Search",
    href: "/dashboard/search",
    icon: Search,
    section: "main",
  },
  {
    id: "projects",
    title: "Projects",
    href: "/dashboard/projects",
    icon: Folder,
    section: "main",
  },

  // {
  //   id: "learner-sessions",
  //   title: "Sessions",
  //   href: "/dashboard/sessions",
  //   icon: CalendarDays,
  //   section: "main",
  //   // Visible to learners/enablers/admins/etc. — everyone except mentors (who
  //   // use the mentor Sessions view) and companies.
  //   dynamicCheck: (roles) =>
  //     !roles.some((r) => r === ROLES.MENTOR || r === ROLES.COMPANY),
  // },
  {
    id: "events",
    title: "Events",
    href: "/dashboard/events",
    icon: Calendar,
    section: "main",
  },
  {
    id: "problem-statements",
    title: "Problem Statements",
    href: "/dashboard/problem-statements",
    icon: BookOpen,
    section: "main",
  },
  {
    id: "weekly-twitches",
    title: "Weekly Twitches",
    href: "/dashboard/weekly-twitches",
    icon: Radio,
    section: "main",
  },
  {
    id: "leaderboard",
    title: "Leaderboard",
    href: "/dashboard/leaderboard",
    icon: Trophy,
    section: "main",
  },
  {
    id: "muverse",
    title: "µVerse",
    href: "/dashboard/muverse",
    icon: Rocket,
    section: "main",
  },
  // {
  //   id: "jobs",
  //   title: "Jobs",
  //   href: "/dashboard/jobs",
  //   icon: Briefcase,
  //   section: "main",
  //   // Companies use the "Job Management" view instead of the community board.
  //   dynamicCheck: (roles) =>
  //     !roles.some((r) => r === ROLES.MENTOR || r === ROLES.COMPANY),
  // },
  {
    id: "talent-pool",
    title: "Talent Pool",
    href: "/dashboard/talent-pool",
    icon: UserCheck,
    section: "main",
    // Any company actor (owner, co-admin, company mentor); the backend
    // refuses learners who are not acting for a company.
    dynamicCheck: (_, context) =>
      !!context.companyAccess &&
      COMPANY_CAPABILITIES[context.companyAccess].viewTalentPool,
  },
  {
    id: "intern-dashboard",
    title: "Intern",
    href: "/dashboard/intern",
    icon: LayoutDashboard,
    section: "main",
    roles: [ROLES.INTERN, ROLES.INTERN_LEAD],
  },

  // ── Management Section (role-gated) ───────────────────────

  {
    id: "mentor-sessions",
    title: "Sessions",
    href: "/dashboard/mentor/sessions",
    icon: CalendarDays,
    section: "management",
    group: "mentoring",
    // Shown to every mentor; the sidebar renders it locked until approval.
    roles: [ROLES.MENTOR],
  },

  {
    id: "mentor-task-requests",
    title: "Task Requests",
    href: "/dashboard/mentor/task-requests",
    icon: FileText,
    section: "management",
    group: "mentoring",
    roles: [ROLES.MENTOR],
  },
  {
    id: "mentor-mentees",
    title: "Mentees",
    href: "/dashboard/mentor/mentees",
    icon: Users,
    section: "management",
    group: "mentoring",
    roles: [ROLES.MENTOR],
  },
  companyPage({
    id: "company-jobs",
    title: "Job Management",
    href: "/dashboard/company/jobs",
    icon: Briefcase,
    subgroup: "operations",
  }),
  companyPage({
    id: "company-tasks",
    title: "Task Management",
    href: "/dashboard/company/tasks",
    icon: ClipboardCheck,
    subgroup: "operations",
  }),
  {
    // Company's own statements. Admin has a separate row in Platform
    // (admin-problem-statements) pointing at the same page.
    id: "company-problem-statements",
    title: "Problem Statements",
    href: "/dashboard/manage-problem-statements",
    icon: BookOpen,
    section: "management",
    group: "company",
    subgroup: "operations",
    roles: [ROLES.COMPANY],
  },

  companyPage({
    id: "company-mentors",
    title: "Mentor Management",
    href: "/dashboard/company/mentors",
    icon: Users,
    subgroup: "operations",
  }),
  {
    id: "company-ig-requests",
    title: "IG Requests",
    href: "/dashboard/company/ig-requests",
    icon: FileText,
    section: "management",
    group: "company",
    subgroup: "operations",
    roles: [ROLES.COMPANY],
  },
  companyPage({
    id: "company-analytics",
    title: "Analytics & Insights",
    href: "/dashboard/company/analytics",
    icon: LineChart,
    subgroup: "insights",
  }),
  companyPage({
    id: "company-admins",
    title: "Co-Administrators",
    href: "/dashboard/company/admin",
    icon: ShieldCheck,
    subgroup: "insights",
  }),
  companyPage({
    id: "company-feedback",
    title: "Impact & Feedback",
    href: "/dashboard/company/feedback",
    icon: HeartHandshake,
    subgroup: "insights",
  }),
  companyPage({
    id: "company-collaborations",
    title: "Collaborations",
    href: "/dashboard/company/collaborations",
    icon: Handshake,
    subgroup: "insights",
  }),
  companyPage({
    id: "company-ig-sponsorship",
    title: "IG Sponsorships",
    href: "/dashboard/company/ig-sponsorship",
    icon: Zap,
    subgroup: "insights",
  }),
  companyPage({
    id: "company-templates",
    title: "Event Templates",
    href: "/dashboard/company/event-templates",
    icon: Layers,
    subgroup: "insights",
  }),
  {
    id: "collaboration-invites",
    title: "Collaboration Invites",
    href: "/dashboard/collaborations/incoming",
    icon: Handshake,
    section: "management",
    group: "platform",
    // Campus Lead (static role) or any "{code} IGLead" — same rule as the route.
    roles: [ROLES.CAMPUS_LEAD],
    dynamicCheck: (roles) =>
      roles.includes(ROLES.CAMPUS_LEAD) || hasIgLeadRole(roles),
  },
  {
    id: "campus-manage",
    title: "Campus",
    href: "/dashboard/campus/manage",
    icon: LayoutDashboard,
    section: "management",
    group: "regions",
    roles: CAMPUS_MANAGEMENT_ROLES,
  },
  {
    id: "campus-score",
    title: "Campus Score",
    href: "/dashboard/campus/score",
    icon: Trophy,
    section: "management",
    group: "regions",
    roles: CAMPUS_SCORE_LEAD_ROLES,
  },
  {
    id: "zonal",
    title: "Zonal",
    href: "/dashboard/zonal",
    icon: Globe,
    section: "management",
    group: "regions",
    roles: ZONAL_ROLES,
  },
  {
    id: "district",
    title: "District",
    href: "/dashboard/district",
    icon: MapPin,
    section: "management",
    group: "regions",
    roles: DISTRICT_ROLES,
  },
  {
    // Distinct from the learner "interest-groups" row in the main list, so the
    // tour's IG-lead step points at this one.
    id: "interest-groups-manage",
    title: "Interest Groups",
    href: "/dashboard/edit-ig",
    icon: Users,
    section: "management",
    group: "platform",
    roles: IG_ROLES,
    // The whole rule lives here on purpose. use-filtered-nav returns
    // `dynamicCheck` whenever it is present — even when `roles` already
    // matched — so a check that only tested the dynamic "{code} IGLead" form
    // would hide this item from plain Admins and IG Leads.
    dynamicCheck: (userRoles) =>
      IG_ROLES.some((role) => userRoles.includes(role)) ||
      hasIgLeadRole(userRoles),
  },
  {
    id: "ig-tasks",
    title: "IG Tasks",
    href: "/dashboard/ig-tasks",
    icon: ClipboardCheck,
    section: "management",
    group: "platform",
    roles: [ROLES.IG_LEAD],
    dynamicCheck: (userRoles) => hasIgLeadRole(userRoles),
  },
  {
    // Shown to IG Cluster Leads who don't have the Management hub (Admins
    // already reach Task Verification via Management → Verification / Task Hub).
    id: "cluster-task-verification",
    title: "Task Verification",
    href: "/dashboard/management/tasks/task-verification",
    icon: ShieldCheck,
    section: "management",
    group: "platform",
    roles: [ROLES.IG_CLUSTER_LEAD],
    dynamicCheck: (userRoles) =>
      hasIgClusterLeadRole(userRoles) && !userRoles.includes(ROLES.ADMIN),
  },
  {
    // For the Campus Activation Team, who don't have the Management hub.
    // Admins reach the same page through their hub tile.
    id: "campus-score-review",
    title: "Campus Score Review",
    href: "/dashboard/management/campus-score",
    icon: Trophy,
    section: "management",
    group: "platform",
    roles: [ROLES.CAMPUS_ACTIVATION_TEAM],
    dynamicCheck: (userRoles) =>
      userRoles.includes(ROLES.CAMPUS_ACTIVATION_TEAM) &&
      !userRoles.includes(ROLES.ADMIN),
  },

  {
    id: "management",
    title: "Management",
    href: "/dashboard/management",
    icon: Shield,
    section: "management",
    group: "platform",
    roles: MANAGEMENT_HUB_ROLES,
  },
  {
    // Admin's row for the same page Company reaches via company-problem-statements.
    id: "admin-problem-statements",
    title: "Problem Statements",
    href: "/dashboard/manage-problem-statements",
    icon: BookOpen,
    section: "management",
    group: "platform",
    roles: [ROLES.ADMIN],
  },
  capabilityPage(
    {
      id: "notifications-manage",
      title: "Notifications",
      href: "/dashboard/management/notifications",
      icon: Bell,
    },
    CAPABILITIES.PUSH_NOTIFICATIONS,
  ),
  {
    id: "url-shortener",
    title: "Url Shortner",
    href: "/dashboard/url-shortener",
    icon: Link,
    section: "management",
    group: "platform",
    roles: MANAGEMENT_ROLES,
  },
  {
    id: "manage-events",
    title: "Manage Events",
    href: "/dashboard/manage-events",
    icon: LayoutDashboard,
    section: "management",
    group: "platform",
    permission: "events:manage",
  },
  {
    id: "weekly-twitches-manage",
    title: "Weekly Twitches",
    href: "/dashboard/management/weekly-twitches",
    icon: Radio,
    section: "management",
    group: "platform",
    roles: ASSOCIATE_MANAGEMENT_ROLES,
    dynamicCheck: (roles) =>
      roles.includes(ROLES.ADMIN) ||
      roles.includes(ROLES.ASSOCIATE) ||
      roles.includes(ROLES.IG_LEAD) ||
      roles.includes(ROLES.ZONAL_CAMPUS_LEAD) ||
      roles.includes(ROLES.DISTRICT_CAMPUS_LEAD),
  },

  // ── Bottom Section (all authenticated users) ──────────────
  {
    id: "settings",
    title: "Settings",
    href: "/dashboard/settings",
    icon: Settings,
    section: "bottom",
  },
] as const;
