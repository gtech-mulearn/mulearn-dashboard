"use client";

/**
 * Permissions: the catalogue, grouped by area. Permissions come from the
 * code; this screen only shows them and who holds each.
 *
 * 📍 src/features/access-control/components/permissions-page.tsx
 */

import { ChevronRight, Search } from "lucide-react";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { QueryErrorState } from "@/components/ui/query-error-state";
import { StateDisplay } from "@/components/ui/state-display";
import { useCatalogue } from "../hooks/use-access-queries";
import { groupByArea, matches } from "../lib/labels";
import { AccessHeader } from "./access-shell";
import {
  InfoNote,
  LoadingRows,
  ScopeKindPill,
  SectionCard,
  SensitivePill,
} from "./access-ui";
import { OptionSelect } from "./option-select";
import { PermissionSheet } from "./permission-sheet";

export function PermissionsPage() {
  const catalogue = useCatalogue();
  const [area, setArea] = useState("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const all = groupByArea(catalogue.data?.permissions ?? []);
  const groups = all
    .filter((g) => area === "all" || g.area === area)
    .map((g) => ({
      ...g,
      permissions: g.permissions.filter((p) => matches(query, p.name, p.label)),
    }))
    .filter((g) => g.permissions.length > 0);
  const count = catalogue.data?.permissions.length ?? 0;
  const shown = groups.reduce((n, g) => n + g.permissions.length, 0);

  return (
    <div className="space-y-6">
      <AccessHeader title="Permissions" />
      <InfoNote>
        Permissions are written in the code, and the backend checks each one.
        The list grows when developers add features. Here you see which roles
        hold them; nobody adds one from this screen.
      </InfoNote>

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="md:w-64">
          <OptionSelect
            label="Area"
            value={area}
            onChange={setArea}
            options={[
              { value: "all", label: "All areas" },
              ...all.map((g) => ({ value: g.area, label: g.label })),
            ]}
          />
        </div>
        <div className="relative md:w-72">
          <Search
            className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            aria-label="Search permissions"
            placeholder="Search permissions"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {catalogue.isLoading ? (
        <LoadingRows rows={8} />
      ) : catalogue.isError ? (
        <QueryErrorState
          title="Couldn't load the permissions."
          error={catalogue.error}
          onRetry={() => catalogue.refetch()}
        />
      ) : groups.length === 0 ? (
        <StateDisplay
          variant="no-results"
          title="No permissions match."
          description="Try another word or area."
        />
      ) : (
        groups.map((group) => (
          <SectionCard
            key={group.area}
            title={group.label}
            action={
              <span className="text-xs text-muted-foreground">
                {group.permissions.length}
              </span>
            }
          >
            <ul className="divide-y">
              {group.permissions.map((entry) => (
                <li key={entry.name}>
                  <button
                    type="button"
                    onClick={() => setOpen(entry.name)}
                    className="flex w-full flex-col gap-2 px-4 py-3 text-left hover:bg-muted/50 sm:flex-row sm:items-center"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-mono text-sm">
                        {entry.name}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {entry.label}
                      </span>
                    </span>
                    <span className="flex flex-wrap items-center gap-1.5">
                      {entry.sensitive && <SensitivePill />}
                      {entry.scopes.map((kind) => (
                        <ScopeKindPill key={kind} kind={kind} />
                      ))}
                      <ChevronRight
                        className="size-4 text-muted-foreground"
                        aria-hidden
                      />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </SectionCard>
        ))
      )}
      {!catalogue.isLoading && !catalogue.isError && (
        <p className="text-xs text-muted-foreground">
          {shown} of {count} permissions
        </p>
      )}

      <PermissionSheet
        name={open}
        bundles={catalogue.data?.bundles ?? []}
        onClose={() => setOpen(null)}
      />
    </div>
  );
}
