import type { Metadata } from "next";
import { AccessOverview } from "@/features/access-control/components/access-overview";

export const metadata: Metadata = {
  title: "Access Control | Management",
  description: "Who can do what, where, and why.",
};

export default function AccessPage() {
  return <AccessOverview />;
}
