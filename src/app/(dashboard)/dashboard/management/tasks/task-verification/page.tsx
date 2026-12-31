import type { Metadata } from "next";
import { TaskVerificationView } from "@/features/tasks";
import { ADMIN_ROLES, hasIgClusterLeadRole, ROLES } from "@/lib/auth/roles";
import { requireRoleOrDynamic } from "@/lib/auth/server";

export const metadata: Metadata = {
  title: "Task Verification",
  description: "Review, approve, and verify pending tasks.",
};

export default async function TaskVerificationPage() {
  await requireRoleOrDynamic(
    [...ADMIN_ROLES, ROLES.IG_CLUSTER_LEAD],
    hasIgClusterLeadRole,
  );
  return <TaskVerificationView />;
}
