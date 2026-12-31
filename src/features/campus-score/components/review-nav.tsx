"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/utils";

export const REVIEW_BASE = "/dashboard/management/campus-score";

const TABS = [
  { href: REVIEW_BASE, label: "Submissions" },
  { href: `${REVIEW_BASE}/cvp-tasks`, label: "Volunteer tasks" },
  { href: `${REVIEW_BASE}/logs`, label: "Activity log", adminOnly: true },
];

/** Page title plus the links between the three reviewer lists. */
export function ReviewHeader({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  return (
    <div className="space-y-4">
      <PageHeader
        title="Campus Score"
        description="Review the work campuses submit and publish volunteer tasks."
      />
      <nav
        aria-label="Campus Score sections"
        className="flex gap-1 overflow-x-auto border-b border-border"
      >
        {TABS.filter((tab) => isAdmin || !tab.adminOnly).map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
