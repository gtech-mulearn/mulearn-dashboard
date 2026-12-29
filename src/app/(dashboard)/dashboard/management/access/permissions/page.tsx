import type { Metadata } from "next";
import { PermissionsPage } from "@/features/access-control/components/permissions-page";

export const metadata: Metadata = {
  title: "Permissions | Access Control",
  description: "Every permission the backend checks, and who holds it.",
};

export default function AccessPermissionsPage() {
  return <PermissionsPage />;
}
