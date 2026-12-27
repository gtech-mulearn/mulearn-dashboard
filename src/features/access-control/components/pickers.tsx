"use client";

/**
 * Pickers the access dialogs share: a person (the dashboard's user search)
 * and an interest group.
 *
 * 📍 src/features/access-control/components/pickers.tsx
 */

import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MuidSearchInput } from "@/components/ui/muid-search-input";
import { useIgOptions } from "../hooks/use-access-queries";
import type { Person } from "../schemas/access.schema";
import { OptionSelect } from "./option-select";

/** Pick one person; once picked, shows them with a way to change. */
export function PersonPicker({
  value,
  onChange,
  disabled,
}: {
  value: Person | null;
  onChange: (person: Person | null) => void;
  disabled?: boolean;
}) {
  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-md border bg-background px-3 py-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{value.full_name}</p>
          <p className="truncate font-mono text-xs text-muted-foreground">
            {value.muid}
          </p>
        </div>
        {!disabled && (
          <Button
            type="button"
            variant="plain"
            size="icon-sm"
            aria-label={`Change person (${value.full_name})`}
            onClick={() => onChange(null)}
          >
            <X className="size-4" aria-hidden />
          </Button>
        )}
      </div>
    );
  }
  return (
    <MuidSearchInput
      placeholder="Search by name or muid…"
      disabled={disabled}
      onSelectUser={(user) =>
        onChange({ id: user.id, muid: user.muid, full_name: user.full_name })
      }
    />
  );
}

export function IgPicker({
  value,
  onChange,
  id,
}: {
  value: string | undefined;
  onChange: (igId: string) => void;
  id?: string;
}) {
  const igs = useIgOptions();
  return (
    <OptionSelect
      id={id}
      label="Interest group"
      value={value}
      onChange={onChange}
      disabled={igs.isLoading}
      placeholder={
        igs.isLoading
          ? "Loading interest groups…"
          : igs.isError
            ? "Couldn't load interest groups"
            : "Choose an interest group"
      }
      options={(igs.data ?? []).map((ig) => ({ value: ig.id, label: ig.name }))}
    />
  );
}
