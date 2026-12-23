/**
 * Interest Group Learning Circles Page
 *
 * 📍 src/app/(dashboard)/dashboard/interest-groups/[id]/learning-circles/page.tsx
 *
 * Every learning circle in one interest group.
 */

import type { Metadata } from "next";
import { IgCircleList } from "@/features/learning-circle";
import { requireAuth } from "@/lib/auth/server";

export const metadata: Metadata = {
  title: "Interest Group Learning Circles",
  description: "Learning circles in this interest group.",
};

export default async function InterestGroupLearningCirclesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Interest group routes are public; the circle list needs a signed-in user.
  await requireAuth();
  const { id } = await params;

  return <IgCircleList igId={id} />;
}
