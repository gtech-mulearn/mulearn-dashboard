/**
 * Management hub sections
 *
 * 📍 src/lib/management-sections.ts
 *
 * The pages inside each Management module. Single source for the module
 * landing pages (they render these as cards) and for the hub search (it
 * surfaces them as direct links). Server-side only: keep it out of client
 * components so the role-verification barrel is not bundled for the browser.
 */

import {
  AlertTriangle,
  Award,
  Building,
  Building2,
  CalendarCheck,
  CheckCircle,
  ClipboardCheck,
  FileSpreadsheet,
  FlaskConical,
  Eye,
  GraduationCap,
  KeyRound,
  Link as LinkIcon,
  ListTodo,
  type LucideIcon,
  MapPin,
  Megaphone,
  PlusSquare,
  RefreshCw,
  ScrollText,
  Settings2,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Ticket,
  ToggleRight,
  Trophy,
  Type,
  Upload,
  User,
  Users,
  Wrench,
} from "lucide-react";
import { verificationTabHref } from "@/features/role-verification";
import {
  ADMIN_ROLES,
  DISCORD_MODERATION_ROLES,
  FELLOW_MANAGEMENT_ROLES,
  INTERN_APPRAISAL_ROLES,
  INTERN_MANAGEMENT_ROLES,
  MANAGEMENT_ROLES,
  TECH_ROLES,
} from "@/lib/auth/roles";

export interface ManagementSection {
  title: string;
  description: string;
  href: string;
  icon: LucideIcon;
  iconBg: string;
  /** Roles that may open this page (same rule the landing page applies). */
  roles: readonly string[];
}

export const USER_MANAGEMENT_ITEMS: readonly ManagementSection[] = [
  {
    title: "Manage Users",
    description: "Add, edit, and delete user accounts.",
    href: "/dashboard/management/manage-users",
    icon: User,
    iconBg: "bg-warning/15 text-warning",
    roles: ADMIN_ROLES,
  },
  {
    title: "Manage Roles",
    description: "Create and configure user role permissions.",
    href: "/dashboard/management/manage-roles",
    icon: Shield,
    iconBg: "bg-success/15 text-success",
    roles: ADMIN_ROLES,
  },
  {
    title: "Manage Interns",
    description: "Manage intern accounts.",
    href: "/dashboard/management/manage-interns",
    icon: Users,
    iconBg: "bg-brand-blue/15 text-brand-blue",
    roles: INTERN_MANAGEMENT_ROLES,
  },
  {
    title: "Intern Appraisal",
    description: "Decide the karma for verified intern tasks.",
    href: "/dashboard/management/manage-interns/appraisal",
    icon: ClipboardCheck,
    iconBg: "bg-success/15 text-success",
    roles: INTERN_APPRAISAL_ROLES,
  },
  {
    title: "Role Verification",
    description: "Verify and assign roles to users.",
    href: verificationTabHref("enabler"),
    icon: ShieldCheck,
    iconBg: "bg-brand-purple/15 text-brand-purple",
    roles: ADMIN_ROLES,
  },
];

export const VERIFICATION_ITEMS: readonly ManagementSection[] = [
  {
    // One card for the unified page: its Mentor / Enabler / College /
    // Company tabs replaced four separate verification pages.
    title: "Role Verification",
    description: "Review mentor, enabler, organization and company requests.",
    href: "/dashboard/management/role-verification",
    icon: ShieldCheck,
    iconBg: "bg-warning/15 text-warning",
    roles: ADMIN_ROLES,
  },
  {
    title: "Session Verification",
    description: "Approve or reject mentor-submitted sessions.",
    href: "/dashboard/management/session-verification",
    icon: CalendarCheck,
    iconBg: "bg-success/15 text-success",
    roles: ADMIN_ROLES,
  },
  {
    title: "Task Verification",
    description: "Review, approve, and verify pending tasks.",
    href: "/dashboard/management/tasks/task-verification",
    icon: ClipboardCheck,
    iconBg: "bg-brand-blue/15 text-brand-blue",
    roles: ADMIN_ROLES,
  },
];

export const TASK_ITEMS: readonly ManagementSection[] = [
  {
    title: "Tasks List",
    description: "View, edit, and manage tasks.",
    href: "/dashboard/management/tasks/list",
    icon: ListTodo,
    iconBg: "bg-warning/15 text-warning",
    roles: ADMIN_ROLES,
  },
  {
    title: "Task Create",
    description: "Verify and create tasks based on interest groups.",
    href: "/dashboard/management/tasks/create",
    icon: PlusSquare,
    iconBg: "bg-success/15 text-success",
    roles: ADMIN_ROLES,
  },
  {
    title: "Task Type",
    description: "Manage Task Types.",
    href: "/dashboard/management/tasks/task-type",
    icon: Type,
    iconBg: "bg-brand-blue/15 text-brand-blue",
    roles: ADMIN_ROLES,
  },
  {
    title: "Tasks Bulk Import",
    description: "Bulk-import tasks via CSV.",
    href: "/dashboard/management/tasks/bulk-import",
    icon: FileSpreadsheet,
    iconBg: "bg-brand-purple/15 text-brand-purple",
    roles: ADMIN_ROLES,
  },
  {
    title: "Task Verification",
    description: "Review, approve, and verify pending tasks.",
    href: "/dashboard/management/tasks/task-verification",
    icon: ClipboardCheck,
    iconBg: "bg-destructive/15 text-destructive",
    roles: ADMIN_ROLES,
  },
];

// The Achievements module opens straight into a tabbed hub, so it has no
// landing grid; these are its routes, listed for search only.
export const ACHIEVEMENT_ITEMS: readonly ManagementSection[] = [
  {
    title: "Achievements List",
    description: "Browse and edit achievements.",
    href: "/dashboard/management/manage-achievements/list",
    icon: Trophy,
    iconBg: "bg-chart-4/15 text-chart-4",
    roles: ADMIN_ROLES,
  },
  {
    title: "Achievement Rules",
    description: "Configure the rules that award achievements.",
    href: "/dashboard/management/manage-achievements/rules",
    icon: SlidersHorizontal,
    iconBg: "bg-chart-4/15 text-chart-4",
    roles: ADMIN_ROLES,
  },
  {
    title: "Simulate Achievements",
    description: "Dry-run a rule before it goes live.",
    href: "/dashboard/management/manage-achievements/simulate",
    icon: FlaskConical,
    iconBg: "bg-chart-4/15 text-chart-4",
    roles: ADMIN_ROLES,
  },
  {
    title: "Issue Achievement",
    description: "Manually award an achievement to a user.",
    href: "/dashboard/management/manage-achievements/issue",
    icon: Award,
    iconBg: "bg-chart-4/15 text-chart-4",
    roles: ADMIN_ROLES,
  },
  {
    title: "Bulk Issue Achievements",
    description: "Award achievements to many users at once.",
    href: "/dashboard/management/manage-achievements/bulk-issue",
    icon: Upload,
    iconBg: "bg-chart-4/15 text-chart-4",
    roles: ADMIN_ROLES,
  },
  {
    title: "Achievement Logs",
    description: "Audit trail of issued achievements.",
    href: "/dashboard/management/manage-achievements/logs",
    icon: ScrollText,
    iconBg: "bg-chart-4/15 text-chart-4",
    roles: ADMIN_ROLES,
  },
];

export const ORG_ITEMS: readonly ManagementSection[] = [
  {
    title: "Manage Organizations",
    description: "Create and manage organization profiles.",
    href: "/dashboard/management/organizations/list",
    icon: Building,
    iconBg: "bg-warning/15 text-warning",
    roles: ADMIN_ROLES,
  },
  {
    title: "Organization Affiliation",
    description: "Manage user affiliations with organizations.",
    href: "/dashboard/management/organizations/affiliation",
    icon: LinkIcon,
    iconBg: "bg-success/15 text-success",
    roles: MANAGEMENT_ROLES,
  },
  {
    title: "Organization Departments",
    description: "Manage organizational departments and structure.",
    href: "/dashboard/management/organizations/departments",
    icon: Building2,
    iconBg: "bg-brand-blue/15 text-brand-blue",
    roles: FELLOW_MANAGEMENT_ROLES,
  },
  {
    title: "Organization Transfer",
    description: "Handle ownership transfers between organizations.",
    href: "/dashboard/management/organizations/transfer",
    icon: RefreshCw,
    iconBg: "bg-brand-purple/15 text-brand-purple",
    roles: ADMIN_ROLES,
  },
  {
    title: "Organization Verification",
    description: "Verify legitimacy of registered organizations.",
    href: verificationTabHref("college"),
    icon: CheckCircle,
    iconBg: "bg-destructive/15 text-destructive",
    roles: ADMIN_ROLES,
  },
];

export const COMMUNITY_ITEMS: readonly ManagementSection[] = [
  {
    title: "Interest Groups",
    description: "Manage user interest groups and categories.",
    href: "/dashboard/management/manage-interest-groups",
    icon: Users,
    iconBg: "bg-warning/15 text-warning",
    roles: FELLOW_MANAGEMENT_ROLES,
  },
  {
    title: "College Levels",
    description: "Manage educational levels and institutions.",
    href: "/dashboard/management/college-levels",
    icon: GraduationCap,
    iconBg: "bg-success/15 text-success",
    roles: FELLOW_MANAGEMENT_ROLES,
  },
  {
    title: "Locations",
    description: "Manage geographical locations for events and users.",
    href: "/dashboard/management/manage-locations",
    icon: MapPin,
    iconBg: "bg-brand-blue/15 text-brand-blue",
    roles: ADMIN_ROLES,
  },
  {
    title: "Channels",
    description: "Configure communication channels.",
    href: "/dashboard/management/channels",
    icon: Megaphone,
    iconBg: "bg-brand-purple/15 text-brand-purple",
    roles: MANAGEMENT_ROLES,
  },
  {
    title: "Discord Moderation",
    description: "Moderate and manage Discord integration.",
    href: "/dashboard/management/discord-moderation",
    icon: Wrench,
    iconBg: "bg-destructive/15 text-destructive",
    roles: DISCORD_MODERATION_ROLES,
  },
];

export const SYSTEM_ITEMS: readonly ManagementSection[] = [
  {
    title: "Features",
    description: "Manage system feature flags and toggles.",
    href: "/dashboard/management/system/features",
    icon: ToggleRight,
    iconBg: "bg-emerald-500/15 text-emerald-500",
    roles: MANAGEMENT_ROLES,
  },
  {
    title: "Karma Voucher",
    description: "Manage karma point vouchers and distribution.",
    href: "/dashboard/management/karma-voucher",
    icon: Ticket,
    iconBg: "bg-warning/15 text-warning",
    roles: FELLOW_MANAGEMENT_ROLES,
  },
  {
    title: "Error Log",
    description: "View and manage system error reports.",
    href: "/dashboard/management/error-log",
    icon: AlertTriangle,
    iconBg: "bg-destructive/15 text-destructive",
    roles: TECH_ROLES,
  },
  {
    title: "Dynamic Type",
    description: "Configure dynamic content types.",
    href: "/dashboard/management/dynamic-type",
    icon: Settings2,
    iconBg: "bg-brand-blue/15 text-brand-blue",
    roles: ADMIN_ROLES,
  },
];

export const ACCESS_ITEMS: readonly ManagementSection[] = [
  {
    title: "Roles",
    description: "Every role, what it allows and who holds it.",
    href: "/dashboard/management/access/roles",
    icon: Shield,
    iconBg: "bg-success/15 text-success",
    roles: ADMIN_ROLES,
  },
  {
    title: "People's access",
    description: "A person's roles, direct grants and everything they can do.",
    href: "/dashboard/management/access/people",
    icon: Users,
    iconBg: "bg-brand-blue/15 text-brand-blue",
    roles: ADMIN_ROLES,
  },
  {
    title: "Permissions",
    description: "Every permission the backend checks, and who holds it.",
    href: "/dashboard/management/access/permissions",
    icon: KeyRound,
    iconBg: "bg-warning/15 text-warning",
    roles: ADMIN_ROLES,
  },
  {
    title: "Access Check",
    description: "Whether someone can do something, and which grant decides.",
    href: "/dashboard/management/access/check",
    icon: Eye,
    iconBg: "bg-brand-purple/15 text-brand-purple",
    roles: ADMIN_ROLES,
  },
  {
    title: "Access Audit Log",
    description: "Every change to roles and access, with undo.",
    href: "/dashboard/management/access/audit",
    icon: ScrollText,
    iconBg: "bg-destructive/15 text-destructive",
    roles: ADMIN_ROLES,
  },
];

/** Sections per hub module, keyed by the module's path in management-items. */
export const SECTIONS_BY_MODULE: Readonly<
  Record<string, readonly ManagementSection[]>
> = {
  "/dashboard/management/user-management": USER_MANAGEMENT_ITEMS,
  "/dashboard/management/access": ACCESS_ITEMS,
  "/dashboard/management/verification": VERIFICATION_ITEMS,
  "/dashboard/management/tasks": TASK_ITEMS,
  "/dashboard/management/manage-achievements": ACHIEVEMENT_ITEMS,
  "/dashboard/management/organizations": ORG_ITEMS,
  "/dashboard/management/community": COMMUNITY_ITEMS,
  "/dashboard/management/system": SYSTEM_ITEMS,
};
