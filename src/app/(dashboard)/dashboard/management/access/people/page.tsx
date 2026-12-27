import type { Metadata } from "next";
import { Suspense } from "react";
import { PeoplePage } from "@/features/access-control/components/people-page";

export const metadata: Metadata = {
  title: "People | Access Control",
  description: "A person's roles, direct grants and everything they can do.",
};

export default function AccessPeoplePage() {
  // The person is read from the address (useSearchParams).
  return (
    <Suspense>
      <PeoplePage />
    </Suspense>
  );
}
