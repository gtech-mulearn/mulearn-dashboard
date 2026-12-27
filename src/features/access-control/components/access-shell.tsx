"use client";

/**
 * The frame of every access screen: the section links and the page header.
 *
 * 📍 src/features/access-control/components/access-shell.tsx
 */

import {
  ClipboardList,
  Eye,
  KeyRound,
  LayoutGrid,
  Shield,
  UserCheck,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const ACCESS_BASE = "/dashboard/management/access";

export const ACCESS_SECTIONS = [
  { href: ACCESS_BASE, label: "Overview", icon: LayoutGrid },
  { href: `${ACCESS_BASE}/roles`, label: "Roles", icon: Shield },
  { href: `${ACCESS_BASE}/people`, label: "People", icon: UserCheck },
  { href: `${ACCESS_BASE}/permissions`, label: "Permissions", icon: KeyRound },
  { href: `${ACCESS_BASE}/check`, label: "Access check", icon: Eye },
  { href: `${ACCESS_BASE}/audit`, label: "Audit log", icon: ClipboardList },
] as const;

/** The section a path belongs to: the longest section href it starts with. */
export function activeSection(pathname: string): string {
  const hit = [...ACCESS_SECTIONS]
    .sort((a, b) => b.href.length - a.href.length)
    .find((s) => pathname === s.href || pathname.startsWith(`${s.href}/`));
  return hit?.href ?? ACCESS_BASE;
}

export function AccessNav() {
  const pathname = usePathname() ?? ACCESS_BASE;
  const active = activeSection(pathname);
  return (
    <nav aria-label="Access control" className="overflow-x-auto">
      <ul className="flex w-max gap-1 rounded-full border bg-card p-1">
        {ACCESS_SECTIONS.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={active === href ? "page" : undefined}
              className={cn(
                "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
                active === href
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function AccessHeader({
  eyebrow = "Access control",
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {eyebrow}
        </p>
        <h1 className="mt-1 text-2xl font-bold text-foreground">{title}</h1>
        {description && (
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {action && <div className="flex shrink-0 gap-2">{action}</div>}
    </header>
  );
}
