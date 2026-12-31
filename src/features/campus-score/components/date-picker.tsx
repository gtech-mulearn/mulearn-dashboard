"use client";

import { CustomDateTimePicker } from "@/components/ui/custom-datetime-picker";
import { cn } from "@/lib/utils";
import { formatDate } from "../lib/format";

interface DatePickerProps {
  /** "YYYY-MM-DD", or "" for none. */
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  min?: string;
  max?: string;
  className?: string;
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
}

// With a time, JS reads the text as local; a bare date is UTC and can shift.
const toLocal = (day?: string) => (day ? new Date(`${day}T00:00`) : undefined);

/** The app's calendar for the API's date-only values. */
export function DatePicker({
  value,
  onChange,
  label,
  placeholder = "Pick a date",
  min,
  max,
  className,
  ...props
}: DatePickerProps) {
  return (
    <CustomDateTimePicker
      {...props}
      hideTime
      clearable
      value={value && `${value}T00:00`}
      onChange={(picked) => onChange(picked.slice(0, 10))}
      minDate={toLocal(min)}
      maxDate={toLocal(max)}
      placeholder={placeholder}
      aria-label={`${label}: ${value ? formatDate(value) : "not set"}`}
      // Looks like the inputs beside it, not like an outline button.
      className={cn(
        "h-9 rounded-md border border-input px-3 py-0 shadow-xs hover:bg-none hover:bg-muted hover:text-foreground aria-invalid:border-destructive",
        className,
      )}
    />
  );
}
