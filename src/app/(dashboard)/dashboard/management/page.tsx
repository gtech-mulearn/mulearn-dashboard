import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CAPABILITIES } from "@/lib/auth/capabilities";
import { hasAnyRole } from "@/lib/auth/permissions";
import { hasCapability, requireAuth } from "@/lib/auth/server";
import {
  getVisibleManagementItems,
  type ManagementItem,
} from "@/lib/management-items";
import {
  type ManagementSection,
  SECTIONS_BY_MODULE,
} from "@/lib/management-sections";
import { cn } from "@/lib/utils";
import { type ManagementEntry, ManagementSearch } from "./management-search";

export const metadata: Metadata = {
  title: "Management",
  description:
    "Manage users, organizations, community settings, and system configurations.",
};

// Search only earns its space once there are enough modules to hunt through.
const SEARCH_MIN_MODULES = 3;

function ModuleCard({ item }: { item: ManagementItem }) {
  return (
    <Link
      href={item.path}
      className="group relative flex h-full flex-col justify-between overflow-hidden rounded-xl border bg-card p-6 shadow-sm transition-all hover:shadow-md hover:ring-2 hover:ring-primary/20"
    >
      <div className="space-y-4">
        <div
          className={cn(
            "flex h-12 w-12 items-center justify-center rounded-lg transition-colors group-hover:bg-primary group-hover:text-primary-foreground",
            item.color,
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
  );
}

function SectionCard({
  section,
  modules,
}: {
  section: ManagementSection;
  modules: string[];
}) {
  return (
    <Link
      href={section.href}
      className="group flex h-full items-start gap-3 rounded-xl border bg-card p-4 shadow-sm transition-all hover:shadow-md hover:ring-2 hover:ring-primary/20"
    >
      <div
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
          section.iconBg,
        )}
      >
        <section.icon className="h-4 w-4" strokeWidth={1.75} />
      </div>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold tracking-tight">
          {section.title}
        </h3>
        <p className="text-xs text-muted-foreground line-clamp-2">
          {section.description}
        </p>
        <p className="mt-1 text-[11px] text-muted-foreground/80">
          in {modules.join(" · ")}
        </p>
      </div>
    </Link>
  );
}

export default async function ManagementPage() {
  const user = await requireAuth();

  const visibleItems = getVisibleManagementItems(user.roles, (capability) =>
    hasCapability(user, capability),
  );

  if (visibleItems.length === 0) {
    redirect("/dashboard?unauthorized=true");
  }

  const entries: ManagementEntry[] = visibleItems.map((item) => ({
    id: `module:${item.path}`,
    kind: "module",
    title: item.title,
    description: item.description,
    href: item.path,
    node: <ModuleCard item={item} />,
  }));

  // A page can be listed under more than one module (e.g. Task Verification):
  // show it once, naming every module it belongs to. Each section applies its
  // own role rule, the same one its module page uses.
  const sections = new Map<
    string,
    { section: ManagementSection; modules: string[] }
  >();
  for (const item of visibleItems) {
    for (const section of SECTIONS_BY_MODULE[item.path] ?? []) {
      if (!hasAnyRole(user.roles, section.roles)) continue;
      const existing = sections.get(section.href);
      if (existing) existing.modules.push(item.title);
      else sections.set(section.href, { section, modules: [item.title] });
    }
  }
  for (const { section, modules } of sections.values()) {
    entries.push({
      id: `section:${section.href}`,
      kind: "section",
      title: section.title,
      description: section.description,
      href: section.href,
      node: <SectionCard section={section} modules={modules} />,
    });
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
      <ManagementSearch
        entries={entries}
        searchable={visibleItems.length >= SEARCH_MIN_MODULES}
      />
    </div>
  );
}
