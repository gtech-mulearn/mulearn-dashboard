import type { Metadata } from "next";
import { EditSubmissionView } from "@/features/campus-score";
import { CAMPUS_SCORE_LEAD_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Edit Submission | Campus Score" };

export default async function EditSubmissionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(CAMPUS_SCORE_LEAD_ROLES);
  const { id } = await params;
  return <EditSubmissionView id={id} />;
}
