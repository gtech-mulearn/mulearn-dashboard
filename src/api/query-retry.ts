import { ApiError } from "./errors";

/**
 * How many times a query is retried after a timeout, whatever its own rule allows (issue 0022): each
 * try can take the client's whole limit (src/api/client.ts), 12 s or more.
 */
const TIMEOUT_RETRIES = 1;

/** The HTTP status of a thrown error, when it has one. */
function statusOf(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null || !("status" in error)) {
    return undefined;
  }
  return typeof error.status === "number" ? error.status : undefined;
}

/**
 * A TanStack Query `retry` rule: up to `retries` retries, none for a status `skip` accepts, and at
 * most one for a timeout (`kind: "timeout"`: the client's own, a 504, or the backend's deadline
 * stop). Every query's own rule is built here, so none retries a timeout more than once. A 502 comes
 * at once and is retried like any other error.
 */
export function queryRetry(
  retries: number,
  skip: (status: number) => boolean = () => false,
): (failureCount: number, error: unknown) => boolean {
  return (failureCount, error) => {
    if (error instanceof ApiError && error.kind === "timeout") {
      return failureCount < Math.min(retries, TIMEOUT_RETRIES);
    }
    const status = statusOf(error);
    if (status !== undefined && skip(status)) return false;
    return failureCount < retries;
  };
}

/** For `queryRetry`: a 4xx, which another try won't change. */
export function isClientError(status: number): boolean {
  return status >= 400 && status < 500;
}

/** For `queryRetry`: a 403, for queries a user without the role may make. */
export function isForbidden(status: number): boolean {
  return status === 403;
}
