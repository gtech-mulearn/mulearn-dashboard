import type { Metadata } from "next";
import { ManageEventDetailView } from "@/features/events";
import { routeParam } from "@/lib/route-param";

export const metadata: Metadata = {
  title: "Event Management",
  description: "Manage details for a specific event.",
};

interface ManageEventDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function ManageEventDetailPage(
  props: ManageEventDetailPageProps,
) {
  const { id } = await props.params;
  return <ManageEventDetailView eventId={routeParam(id)} />;
}
