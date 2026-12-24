import type { Metadata } from "next";
import { Suspense } from "react";
import { IgTasksView } from "@/features/tasks";
import { hasIgLeadRole, ROLES } from "@/lib/auth/roles";
import { requireRoleOrDynamic } from "@/lib/auth/server";

export const metadata: Metadata = {
  title: "IG Tasks",
  description:
    "Create, edit, resubmit, and track verification status for Interest Group tasks.",
};

export default async function IgTasksPage() {
  await requireRoleOrDynamic([ROLES.IG_LEAD], hasIgLeadRole);
  return (
    <Suspense>
      <IgTasksView />
    </Suspense>
  );
}
