import type { Metadata } from "next";
import { RolesList } from "@/features/access-control/components/roles-list";

export const metadata: Metadata = {
  title: "Roles | Access Control",
  description: "Every role and what it allows.",
};

export default function AccessRolesPage() {
  return <RolesList />;
}
