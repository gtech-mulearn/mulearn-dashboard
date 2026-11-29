"use client";

import { QueryErrorResetBoundary } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { InlineErrorFallback } from "@/components/ui/errors/InlineErrorFallback";
import { SectionErrorFallback } from "@/components/ui/errors/SectionErrorFallback";
import { AppErrorBoundary } from "@/lib/error-handling/AppErrorBoundary";

interface SectionErrorBoundaryProps {
  /** Names the section in the error log, e.g. "karma-earners". */
  name: string;
  /**
   * "section" (the default) shows the full SectionErrorFallback card; "inline" shows the compact
   * InlineErrorFallback, for slots that are normally small: a banner, a row of actions, the shell.
   */
  variant?: "section" | "inline";
  children: ReactNode;
}

/**
 * Error boundary for one separately loaded section of a page (a dashboard
 * widget, a side panel), so a failing section doesn't blank the page.
 *
 * It renders no element of its own and logs through the error-logging service.
 * What it catches: errors thrown while the section renders. Query errors reach it
 * only from queries that opt into `throwOnError`; today none do, so a failed
 * request still shows the widget's own error or empty state.
 * Retry remounts the section and resets any queries that threw into this
 * boundary. A section whose data comes from its parent re-renders with the same
 * data, so a crash caused by that data comes back until the data changes.
 */
export function SectionErrorBoundary({
  name,
  variant = "section",
  children,
}: SectionErrorBoundaryProps) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <AppErrorBoundary
          fallback={
            variant === "inline" ? InlineErrorFallback : SectionErrorFallback
          }
          onReset={reset}
          context={{ context: "SectionErrorBoundary", section: name }}
        >
          {children}
        </AppErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}
