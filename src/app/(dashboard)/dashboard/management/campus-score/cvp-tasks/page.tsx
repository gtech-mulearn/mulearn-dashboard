import type { Metadata } from "next";
import { CvpTasksView } from "@/features/campus-score";
import { hasAnyRole } from "@/lib/auth/permissions";
import { ADMIN_ROLES, CAMPUS_SCORE_REVIEW_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Volunteer Tasks | Campus Score" };

export default async function CvpTasksPage() {
  const user = await requireRole(CAMPUS_SCORE_REVIEW_ROLES);
  return <CvpTasksView isAdmin={hasAnyRole(user.roles, ADMIN_ROLES)} />;
}
