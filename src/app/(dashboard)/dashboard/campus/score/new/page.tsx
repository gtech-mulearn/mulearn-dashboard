import type { Metadata } from "next";
import {
  NewSubmissionView,
  SubmissionTypeSchema,
} from "@/features/campus-score";
import { CAMPUS_SCORE_LEAD_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "New Submission | Campus Score" };

export default async function NewSubmissionPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string | string[] }>;
}) {
  await requireRole(CAMPUS_SCORE_LEAD_ROLES);
  const { type } = await searchParams;
  return <NewSubmissionView type={SubmissionTypeSchema.safeParse(type).data} />;
}
