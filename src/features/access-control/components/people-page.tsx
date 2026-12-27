"use client";

/**
 * People: find a person, then see and change their access. The person is
 * kept in the address (`?user=`), so other screens can link here.
 *
 * 📍 src/features/access-control/components/people-page.tsx
 */

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { StateDisplay } from "@/components/ui/state-display";
import { AccessHeader } from "./access-shell";
import { SectionCard } from "./access-ui";
import { PersonAccess } from "./person-access";
import { PersonPicker } from "./pickers";

export function PeoplePage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const userId = params.get("user");

  return (
    <div className="space-y-6">
      <AccessHeader
        title="People"
        description="Find someone to see every role they hold or held, the permissions given to them directly, and everything they can do."
      />
      <SectionCard>
        <div className="max-w-md space-y-1.5 p-4">
          <p className="text-sm font-medium">Person</p>
          <PersonPicker
            value={null}
            onChange={(person) =>
              person &&
              router.replace(
                `${pathname}?user=${encodeURIComponent(person.id)}`,
              )
            }
          />
        </div>
      </SectionCard>
      {userId ? (
        <PersonAccess key={userId} userId={userId} />
      ) : (
        <StateDisplay
          variant="no-results"
          title="Pick a person."
          description="Search by name or muid to open their access."
        />
      )}
    </div>
  );
}
