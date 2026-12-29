import type { Metadata } from "next";
import { AuditLog } from "@/features/access-control/components/audit-log";

export const metadata: Metadata = {
  title: "Audit Log | Access Control",
  description: "Every change to roles and access.",
};

export default function AccessAuditPage() {
  return <AuditLog />;
}
