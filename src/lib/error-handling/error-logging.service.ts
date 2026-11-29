import { scrubPII } from "./scrub";
import { isErrorReportingEnabled, SentryLogger } from "./sentry";
import type { ErrorLogContext, LoggerAdapter } from "./types";

export type { ErrorLogContext, LoggerAdapter } from "./types";

class ConsoleLogger implements LoggerAdapter {
  log(error: Error, context?: ErrorLogContext): void {
    if (process.env.NODE_ENV === "development") {
      console.group("🚨 Error Boundary Caught Error");
      console.error(error);
      if (context) {
        console.table(context);
      }
      console.groupEnd();
    } else {
      console.error(
        `[ErrorBoundary] ${error.name}: ${error.message}`,
        context?.digest ? `(digest: ${context.digest})` : "",
      );
    }
  }
}

class ErrorLoggingService {
  private static instance: ErrorLoggingService;
  private adapters: LoggerAdapter[] = [];

  private constructor() {
    this.registerAdapter(new ConsoleLogger());
    if (isErrorReportingEnabled()) this.registerAdapter(new SentryLogger());
  }

  public static getInstance(): ErrorLoggingService {
    if (!ErrorLoggingService.instance) {
      ErrorLoggingService.instance = new ErrorLoggingService();
    }
    return ErrorLoggingService.instance;
  }

  public registerAdapter(adapter: LoggerAdapter): void {
    this.adapters.push(adapter);
  }

  public logError(error: Error, context?: ErrorLogContext): void {
    const safeContext = context ? scrubPII(context) : context;
    this.adapters.forEach((adapter) => {
      adapter.log(error, safeContext);
    });
  }
}

export const errorLogger = ErrorLoggingService.getInstance();
