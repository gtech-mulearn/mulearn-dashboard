"use client";

import { DatePicker } from "./date-picker";

interface DateRangeProps {
  from: string;
  to: string;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
}

export function DateRange({ from, to, onFrom, onTo }: DateRangeProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <DatePicker
        label="From date"
        placeholder="From date"
        className="sm:w-52"
        value={from}
        max={to}
        onChange={onFrom}
      />
      <DatePicker
        label="To date"
        placeholder="To date"
        className="sm:w-52"
        value={to}
        min={from}
        onChange={onTo}
      />
    </div>
  );
}
