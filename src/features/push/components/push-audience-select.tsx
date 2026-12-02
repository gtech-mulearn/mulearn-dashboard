"use client";

import { Check, ChevronDown, Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { usePushAudienceOptions } from "../hooks";
import type { PushAudienceOption, PushAudienceType } from "../types";

const SEARCH_PLACEHOLDER: Record<Exclude<PushAudienceType, "all">, string> = {
  roles: "Search roles…",
  igs: "Search interest groups…",
  colleges: "Search colleges by name or code…",
  muids: "Search users by name or muid…",
};

const TRIGGER_PLACEHOLDER: Record<Exclude<PushAudienceType, "all">, string> = {
  roles: "Select roles…",
  igs: "Select interest groups…",
  colleges: "Select colleges…",
  muids: "Select users…",
};

interface PushAudienceSelectProps {
  type: Exclude<PushAudienceType, "all">;
  selected: PushAudienceOption[];
  onChange: (next: PushAudienceOption[]) => void;
  disabled?: boolean;
}

/**
 * Searchable multi-select dropdown for campaign audience values backed by the
 * capability-guarded `/api/v1/push/admin/audience-options/` endpoint.
 */
export function PushAudienceSelect({
  type,
  selected,
  onChange,
  disabled = false,
}: PushAudienceSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  const isRemoteSearch = type === "colleges" || type === "muids";

  useEffect(() => {
    setQuery("");
    setDebouncedQuery("");
  }, [type]);

  useEffect(() => {
    if (!isRemoteSearch) {
      setDebouncedQuery("");
      return;
    }
    const timer = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(timer);
  }, [query, isRemoteSearch]);

  const {
    data: options = [],
    isLoading,
    isError,
  } = usePushAudienceOptions(type, isRemoteSearch ? debouncedQuery : "");

  const selectedIds = new Set(selected.map((item) => item.id));

  function toggle(option: PushAudienceOption) {
    if (selectedIds.has(option.id)) {
      onChange(selected.filter((item) => item.id !== option.id));
    } else {
      onChange([...selected, option]);
    }
  }

  function remove(id: string, event: React.MouseEvent) {
    event.stopPropagation();
    onChange(selected.filter((item) => item.id !== id));
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild disabled={disabled}>
        <div
          id="push-audience-ids"
          role="combobox"
          aria-expanded={open}
          tabIndex={disabled ? -1 : 0}
          onKeyDown={(e) => {
            if (!disabled && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              setOpen((prev) => !prev);
            }
          }}
          className={cn(
            "flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background outline-none",
            "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
          )}
        >
          {selected.length === 0 ? (
            <span className="flex-1 text-muted-foreground">
              {TRIGGER_PLACEHOLDER[type]}
            </span>
          ) : (
            <div className="flex flex-1 flex-wrap gap-1.5">
              {selected.map((item) => (
                <Badge key={item.id} variant="secondary" className="gap-1 pr-1">
                  <span className="max-w-[220px] truncate">{item.label}</span>
                  {!disabled && (
                    <button
                      type="button"
                      aria-label={`Remove ${item.label}`}
                      onClick={(e) => remove(item.id, e)}
                      className="rounded-sm opacity-60 hover:opacity-100 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </Badge>
              ))}
            </div>
          )}
          <ChevronDown
            className={cn(
              "ml-auto h-4 w-4 shrink-0 opacity-50 transition-transform",
              open && "rotate-180",
            )}
          />
        </div>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[var(--radix-popover-trigger-width)] p-0"
      >
        <Command shouldFilter={!isRemoteSearch}>
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder={SEARCH_PLACEHOLDER[type]}
          />
          <CommandList>
            {isLoading ? (
              <div className="flex items-center justify-center gap-2 py-6 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Loading options…
              </div>
            ) : isError ? (
              <div className="py-6 text-center text-xs text-destructive">
                Couldn&apos;t load audience options.
              </div>
            ) : (
              <>
                <CommandEmpty>No matching options.</CommandEmpty>
                <CommandGroup>
                  {options.map((option) => {
                    const checked = selectedIds.has(option.id);
                    return (
                      <CommandItem
                        key={option.id}
                        value={option.label}
                        onSelect={() => toggle(option)}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4 shrink-0",
                            checked ? "opacity-100 text-primary" : "opacity-0",
                          )}
                        />
                        <span className="truncate">{option.label}</span>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
