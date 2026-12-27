"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { getApiResponseError } from "@/hooks/use-get-error";

export function useTaskQueryErrorToast(error: unknown, fallback: string): void {
  useEffect(() => {
    if (!error) return;
    toast.error(getApiResponseError(error, { fallback }), { id: fallback });
  }, [error, fallback]);
}

/** Skip retries on 403/404 auth/missing-resource errors across task queries. */
export function shouldRetryTaskQuery(
  failureCount: number,
  error: unknown,
): boolean {
  if (error instanceof Error && "status" in error) {
    const status = (error as { status: number }).status;
    if (status === 403 || status === 404) return false;
  }
  return failureCount < 2;
}
