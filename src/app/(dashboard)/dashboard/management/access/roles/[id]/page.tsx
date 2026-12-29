import type { Metadata } from "next";
import { RoleDetailView } from "@/features/access-control/components/role-detail";

export const metadata: Metadata = {
  title: "Role | Access Control",
  description: "A role's permissions, people, settings and history.",
};

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function AccessRolePage({ params }: PageProps) {
  const { id } = await params;
  return <RoleDetailView roleId={id} />;
}
