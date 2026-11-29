// Runs in the browser before the app hydrates (Next.js instrumentation-client).
// Starts Sentry error reporting only when NEXT_PUBLIC_SENTRY_DSN is set (issue 0026).
import { initErrorReporting } from "@/lib/error-handling/sentry";

void initErrorReporting();
