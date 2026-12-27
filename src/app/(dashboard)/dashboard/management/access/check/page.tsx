import type { Metadata } from "next";
import { AccessCheck } from "@/features/access-control/components/access-check";

export const metadata: Metadata = {
  title: "Access Check | Access Control",
  description: "Whether someone can do something, and why.",
};

export default function AccessCheckPage() {
  return <AccessCheck />;
}
