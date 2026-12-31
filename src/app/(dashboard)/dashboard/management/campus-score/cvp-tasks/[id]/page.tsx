import type { Metadata } from "next";
import { CvpTaskDetailView } from "@/features/campus-score";
import { CAMPUS_SCORE_REVIEW_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Volunteer Task | Campus Score" };

export default async function CvpTaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(CAMPUS_SCORE_REVIEW_ROLES);
  const { id } = await params;
  return <CvpTaskDetailView id={id} />;
}
