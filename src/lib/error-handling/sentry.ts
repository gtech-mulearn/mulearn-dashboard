/**
 * Sentry error reporting, as an adapter of the error-logging service (ADR-014, issue 0026).
 *
 * Inert unless `NEXT_PUBLIC_SENTRY_DSN` is set at build time, and only ever in the browser: the
 * SDK is loaded with a dynamic import on first use, so without a DSN no reporting code runs and
 * nothing is requested. Errors only: no tracing, no session replay, no release-health sessions,
 * and no `sentry-trace` or `baggage` header on backend calls (the backend's CORS refuses them).
 */
import type { StartedSentry } from "./sentry-client";
import type { ErrorLogContext, LoggerAdapter } from "./types";

function sentryDsn(): string | undefined {
  // Written out in full so Next.js inlines it at build time.
  return process.env.NEXT_PUBLIC_SENTRY_DSN || undefined;
}

/** True only in the browser, with a DSN configured. */
export function isErrorReportingEnabled(): boolean {
  return typeof window !== "undefined" && Boolean(sentryDsn());
}

let sdk: Promise<StartedSentry | null> | undefined;

function loadSentry(): Promise<StartedSentry | null> {
  const dsn = sentryDsn();
  if (!dsn || typeof window === "undefined") return Promise.resolve(null);
  sdk ??= import("./sentry-client")
    .then(({ startSentry }) => startSentry(dsn))
    .catch(() => null);
  return sdk;
}

/** Starts Sentry early, so unhandled errors are caught too. Does nothing without a DSN. */
export async function initErrorReporting(): Promise<void> {
  if (!isErrorReportingEnabled()) return;
  await loadSentry();
}

/** Sends errors logged through the error-logging service to Sentry. */
export class SentryLogger implements LoggerAdapter {
  log(error: Error, context?: ErrorLogContext): void {
    if (!isErrorReportingEnabled()) return;
    void loadSentry().then((Sentry) => {
      Sentry?.captureException(error, {
        contexts: context ? { details: context } : undefined,
      });
    });
  }
}
