"use client";

import { Button } from "@/components/ui/button";
import { MultiSelect } from "@/components/ui/multi-select";
import { useInterestGroupsList } from "@/features/home/hooks";
import { getApiResponseError } from "@/hooks/use-get-error";

interface PreferredIgSelectProps {
  value: string[];
  onChange: (value: string[]) => void;
  /** Saved IGs with their status, including ones not in the active list. */
  savedIgs?: ReadonlyArray<{ id: string; status: string }>;
  disabled?: boolean;
  dropUp?: boolean;
}

/**
 * Interest Group picker for the mentor forms. The list API returns active IGs
 * only, so a saved IG missing from it is shown as a removable "Inactive IG" or
 * "Unavailable IG" chip; otherwise it would count towards the limit unseen.
 */
export function PreferredIgSelect({
  value,
  onChange,
  savedIgs = [],
  disabled,
  dropUp,
}: PreferredIgSelectProps) {
  const { data, error, isLoadingError, refetch } = useInterestGroupsList();

  if (isLoadingError) {
    return (
      <div
        role="alert"
        className="flex items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
      >
        <span>
          {getApiResponseError(error, {
            fallback: "Couldn't load Interest Groups.",
          })}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void refetch()}
        >
          Retry
        </Button>
      </div>
    );
  }

  const missingLabel = (id: string) => {
    const status = savedIgs.find((ig) => ig.id === id)?.status;
    // No status: deleted. "active": the cached list is behind.
    return status && status !== "active" ? "Inactive IG" : "Unavailable IG";
  };

  return (
    <MultiSelect
      options={(data ?? []).map((ig) => ({ value: ig.id, label: ig.name }))}
      value={value}
      onChange={onChange}
      placeholder="Select IGs you want to mentor in..."
      disabled={disabled}
      dropUp={dropUp}
      // Until the list loads, every saved IG would look unavailable.
      unknownLabel={data ? missingLabel : undefined}
    />
  );
}
