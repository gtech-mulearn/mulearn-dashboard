/**
 * Access control layout
 *
 * 📍 src/app/(dashboard)/dashboard/management/access/layout.tsx
 *
 * Admins only (the route map says the same). The API checks access.view and
 * access.edit on every call; this guard only keeps others off the pages.
 */

import type { ReactNode } from "react";
import { AccessNav } from "@/features/access-control/components/access-shell";
import { ADMIN_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";

export default async function AccessLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireRole(ADMIN_ROLES);
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 py-6">
      <AccessNav />
      {children}
    </div>
  );
}
