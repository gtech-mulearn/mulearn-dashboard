export interface ErrorLogContext {
  componentStack?: string;
  digest?: string;
  [key: string]: unknown;
}

export interface LoggerAdapter {
  log(error: Error, context?: ErrorLogContext): void;
}
