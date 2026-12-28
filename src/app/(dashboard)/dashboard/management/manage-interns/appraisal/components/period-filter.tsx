"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getISTDateString } from "@/features/intern";

export type TPeriod = { year?: number; month?: number; week?: number };

const ALL = "ALL";
const WEEKS = [1, 2, 3, 4, 5];
const MONTHS = Array.from({ length: 12 }, (_, i) => ({
  value: i + 1,
  label: new Date(2000, i, 1).toLocaleDateString(undefined, { month: "long" }),
}));

function PeriodSelect({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  value: number | undefined;
  options: { value: number; label: string }[];
  disabled?: boolean;
  onChange: (value: number | undefined) => void;
}) {
  return (
    <Select
      value={value?.toString() ?? ALL}
      onValueChange={(v) => v && onChange(v === ALL ? undefined : Number(v))}
      disabled={disabled}
    >
      <SelectTrigger aria-label={label} className="w-full text-xs sm:w-32">
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper">
        <SelectItem value={ALL} className="text-xs">
          Any {label.toLowerCase()}
        </SelectItem>
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={String(option.value)}
            className="text-xs"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** The API needs a year to filter by month, and a month to filter by week. */
export function PeriodFilter({
  value,
  onChange,
  showWeek,
}: {
  value: TPeriod;
  onChange: (value: TPeriod) => void;
  showWeek?: boolean;
}) {
  const [currentYear, currentMonth] = getISTDateString().split("-").map(Number);
  const daysInMonth =
    value.year && value.month
      ? new Date(value.year, value.month, 0).getDate()
      : 31;

  return (
    <>
      <PeriodSelect
        label="Year"
        value={value.year}
        options={[currentYear, currentYear - 1, currentYear - 2].map((y) => ({
          value: y,
          label: String(y),
        }))}
        onChange={(year) => onChange({ year })}
      />
      <PeriodSelect
        label="Month"
        value={value.month}
        options={
          value.year === currentYear ? MONTHS.slice(0, currentMonth) : MONTHS
        }
        disabled={!value.year}
        onChange={(month) => onChange({ year: value.year, month })}
      />
      {showWeek && (
        <PeriodSelect
          label="Week"
          value={value.week}
          // A 28-day month has no fifth week.
          options={WEEKS.filter((w) => (w - 1) * 7 < daysInMonth).map((w) => ({
            value: w,
            label: `Week ${w}`,
          }))}
          disabled={!value.month}
          onChange={(week) => onChange({ ...value, week })}
        />
      )}
    </>
  );
}
