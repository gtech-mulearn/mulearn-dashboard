import type { Metadata } from "next";
import { ReviewListView } from "@/features/campus-score";
import { hasAnyRole } from "@/lib/auth/permissions";
import { ADMIN_ROLES, CAMPUS_SCORE_REVIEW_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Campus Score | Management" };

export default async function ReviewListPage() {
  const user = await requireRole(CAMPUS_SCORE_REVIEW_ROLES);
  return <ReviewListView isAdmin={hasAnyRole(user.roles, ADMIN_ROLES)} />;
}
