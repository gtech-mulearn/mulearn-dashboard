import type { Metadata } from "next";
import { LogsView } from "@/features/campus-score";
import { ADMIN_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Activity Log | Campus Score" };

export default async function LogsPage() {
  await requireRole(ADMIN_ROLES);
  return <LogsView />;
}
