import type { Metadata } from "next";
import { ReviewDetailView } from "@/features/campus-score";
import { CAMPUS_SCORE_REVIEW_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Review Submission | Campus Score" };

export default async function ReviewDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(CAMPUS_SCORE_REVIEW_ROLES);
  const { id } = await params;
  return <ReviewDetailView id={id} />;
}
