"use client";

import { QueryErrorResetBoundary } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { SectionErrorFallback } from "@/components/ui/errors/SectionErrorFallback";
import { AppErrorBoundary } from "@/lib/error-handling/AppErrorBoundary";

interface SectionErrorBoundaryProps {
  /** Names the section in the error log, e.g. "karma-earners". */
  name: string;
  children: ReactNode;
}

/**
 * Error boundary for one separately loaded section of a page (a dashboard
 * widget, a side panel), so a failing section doesn't blank the page.
 *
 * It renders no element of its own, logs through the error-logging service,
 * and shows `SectionErrorFallback`. Its retry resets the failed queries and
 * remounts the section, so only that section's data is fetched again.
 */
export function SectionErrorBoundary({
  name,
  children,
}: SectionErrorBoundaryProps) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <AppErrorBoundary
          fallback={SectionErrorFallback}
          onReset={reset}
          context={{ context: "SectionErrorBoundary", section: name }}
        >
          {children}
        </AppErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}
