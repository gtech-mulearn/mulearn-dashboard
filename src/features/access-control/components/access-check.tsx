"use client";

/**
 * Access check: can a person do something (in an interest group), and which
 * grant decides it. Below, everything the person can do.
 *
 * 📍 src/features/access-control/components/access-check.tsx
 */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { QueryErrorState } from "@/components/ui/query-error-state";
import { useCatalogue, useCheck, usePerson } from "../hooks/use-access-queries";
import type { Person } from "../schemas/access.schema";
import { AccessHeader } from "./access-shell";
import { LoadingRows, SectionCard } from "./access-ui";
import { CheckResultCard } from "./check-result-card";
import { EffectiveTable } from "./effective-table";
import { OptionSelect } from "./option-select";
import { IgPicker, PersonPicker } from "./pickers";

export function AccessCheck() {
  const catalogue = useCatalogue();
  const [person, setPerson] = useState<Person | null>(null);
  const [permission, setPermission] = useState<string | undefined>();
  const [igId, setIgId] = useState<string | undefined>();
  const params =
    person && permission
      ? { user: person.id, permission, ...(igId ? { ig: igId } : {}) }
      : null;
  const check = useCheck(params);
  const everything = usePerson(person?.id ?? null);

  return (
    <div className="space-y-6">
      <AccessHeader
        title="Access check"
        description="See whether someone can do something, and which role or grant decides it."
      />

      <SectionCard>
        <div className="grid gap-4 p-4 md:grid-cols-3">
          <div className="space-y-1.5">
            <Label>Person</Label>
            <PersonPicker value={person} onChange={setPerson} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="check-permission">Permission</Label>
            <OptionSelect
              id="check-permission"
              label="Permission"
              value={permission}
              onChange={setPermission}
              placeholder={
                catalogue.isLoading
                  ? "Loading permissions…"
                  : "Choose a permission"
              }
              options={[...(catalogue.data?.permissions ?? [])]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((p) => ({ value: p.name, label: p.name }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="check-ig">Interest group (optional)</Label>
            <div className="flex gap-2">
              <IgPicker id="check-ig" value={igId} onChange={setIgId} />
              {igId && (
                <Button variant="secondary" onClick={() => setIgId(undefined)}>
                  Clear
                </Button>
              )}
            </div>
          </div>
        </div>
      </SectionCard>

      {params &&
        (check.isLoading ? (
          <LoadingRows rows={2} />
        ) : check.isError ? (
          <QueryErrorState
            title="Couldn't run the check."
            error={check.error}
            onRetry={() => check.refetch()}
          />
        ) : (
          check.data && <CheckResultCard result={check.data} />
        ))}

      {person && (
        <SectionCard title={`Everything ${person.full_name} can do`}>
          {everything.isLoading ? (
            <LoadingRows />
          ) : everything.isError || !everything.data ? (
            <QueryErrorState
              title="Couldn't load what they can do."
              error={everything.error}
              onRetry={() => everything.refetch()}
            />
          ) : (
            <EffectiveTable effective={everything.data.effective} />
          )}
        </SectionCard>
      )}
    </div>
  );
}
