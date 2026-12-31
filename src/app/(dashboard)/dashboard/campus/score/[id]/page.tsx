import type { Metadata } from "next";
import { SubmissionDetailView } from "@/features/campus-score";
import { CAMPUS_SCORE_LEAD_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Submission | Campus Score" };

export default async function SubmissionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(CAMPUS_SCORE_LEAD_ROLES);
  const { id } = await params;
  return <SubmissionDetailView id={id} />;
}
