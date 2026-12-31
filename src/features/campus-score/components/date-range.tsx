"use client";

import { Input } from "@/components/ui/input";

interface DateRangeProps {
  from: string;
  to: string;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
}

export function DateRange({ from, to, onFrom, onTo }: DateRangeProps) {
  return (
    <div className="flex items-center gap-2">
      <Input
        type="date"
        className="w-40"
        aria-label="From date"
        value={from}
        max={to || undefined}
        onChange={(e) => onFrom(e.target.value)}
      />
      <span className="text-sm text-muted-foreground">to</span>
      <Input
        type="date"
        className="w-40"
        aria-label="To date"
        value={to}
        min={from || undefined}
        onChange={(e) => onTo(e.target.value)}
      />
    </div>
  );
}
