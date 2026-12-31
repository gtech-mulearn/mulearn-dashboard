/**
 * Interest Group Detail Page
 *
 * 📍 src/app/(dashboard)/dashboard/interest-groups/[id]/page.tsx
 *
 * Detailed view of a specific interest group.
 */

import type { Metadata } from "next";
import { InterestGroupDetailClient } from "@/features/interest-groups";
import { IgLearningCircles } from "@/features/learning-circle";
import { isAuthenticated } from "@/lib/auth/server";

export const metadata: Metadata = {
  title: "Interest Group Details",
  description: "Detailed view of a specific interest group.",
};

export default async function InterestGroupDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  // This page is public but the circle list is not: a visitor's request would
  // redirect them to /login.
  const signedIn = await isAuthenticated();

  return (
    <InterestGroupDetailClient
      // Keyed so one group's circles never show on another's page
      learningCircles={
        signedIn ? <IgLearningCircles key={id} igId={id} /> : null
      }
    />
  );
}
