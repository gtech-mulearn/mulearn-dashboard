import { format, isValid, parseISO } from "date-fns";

function formatWith(value: string | null | undefined, pattern: string) {
  if (!value) return "—";
  // parseISO reads a date-only value as local, so the day never shifts.
  const date = parseISO(value);
  return isValid(date) ? format(date, pattern) : "—";
}

export const formatDate = (value?: string | null) =>
  formatWith(value, "d MMM yyyy");

export const formatDateTime = (value?: string | null) =>
  formatWith(value, "d MMM yyyy, h:mm a");
