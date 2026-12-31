import { ApiError, extractDjangoMessage } from "@/api/errors";

/** The API answers 400 for a month or year it has no records for. */
export function isNoDataForPeriod(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 400 &&
    /no data for this period/i.test(extractDjangoMessage(error.data) ?? "")
  );
}
