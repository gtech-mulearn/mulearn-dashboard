"use client";

/**
 * A labelled single-choice select over plain options.
 *
 * 📍 src/features/access-control/components/option-select.tsx
 */

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { ChipOption } from "./access-ui";

export function OptionSelect({
  label,
  value,
  onChange,
  options,
  placeholder = "Choose…",
  disabled,
  className,
  id,
}: {
  /** Read by screen readers; the visible label is the caller's. */
  label: string;
  value: string | undefined;
  onChange: (value: string) => void;
  options: readonly ChipOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
}) {
  return (
    <Select value={value ?? ""} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger
        id={id}
        aria-label={label}
        className={cn("w-full bg-background", className)}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
