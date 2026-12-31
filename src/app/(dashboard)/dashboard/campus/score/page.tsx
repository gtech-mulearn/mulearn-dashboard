import type { Metadata } from "next";
import { SubmissionsView } from "@/features/campus-score";
import { CAMPUS_SCORE_LEAD_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = {
  title: "Campus Score",
  description: "Submit your campus's work and track its review.",
};

export default async function CampusScorePage() {
  await requireRole(CAMPUS_SCORE_LEAD_ROLES);
  return <SubmissionsView />;
}
