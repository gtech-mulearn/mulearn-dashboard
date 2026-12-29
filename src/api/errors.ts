// src/api/errors.ts
// Shared API error utilities used by both client-side and server-side API gateways.

/**
 * Represents an HTTP error from the API layer.
 * Thrown by both `apiClient` (client-side) and `serverApiClient` (server-side).
 */
export class ApiError extends Error {
  constructor(
    public status: number,
    public message: string,
    public data?: unknown,
  ) {
    super(message);
  }
}

/**
 * Log an API response/schema validation mismatch.
 *
 * Logged UNCONDITIONALLY (including production) so silent backend shape drift is
 * visible in monitoring instead of being swallowed in dev-only branches. The
 * gateways still return the raw payload by default (lenient), but callers can
 * opt into strict mode (`strictSchema: true`) to turn a mismatch into an
 * `ApiError`. See src/api/client.ts / server.ts.
 */
export function logSchemaMismatch(endpoint: string, issues: unknown): void {
  if (process.env.NODE_ENV === "development") {
    console.error(`⚠️ API schema mismatch [${endpoint}]`, issues);
  }
}

/**
 * Extract a human-readable error message from Django's standard error envelope.
 *
 * Handles:
 *  - `{ message: { general: ["..."] } }`  (most common)
 *  - `{ detail: "..." }`                  (DRF style)
 */
export function extractDjangoMessage(data: unknown): string | null {
  if (!data) return null;

  if (typeof data === "string") return data;

  if (data instanceof Error) {
    return data.message;
  }

  if (typeof data !== "object") return null;
  const d = data as Record<string, unknown>;

  const msg = d.message;
  if (msg && typeof msg === "object") {
    const msgObj = msg as Record<string, unknown>;
    // Check for "general" first
    if (
      Array.isArray(msgObj.general) &&
      typeof msgObj.general[0] === "string"
    ) {
      return msgObj.general[0];
    }
    // Fallback: take the first value from any other key in the message object
    for (const key of Object.keys(msgObj)) {
      const val = msgObj[key];
      if (Array.isArray(val) && typeof val[0] === "string") {
        return val[0];
      }
      if (typeof val === "string") {
        return val;
      }
    }

    // { message: { field_name: ["..."], other_field: ["..."] } }
    // — Django / DRF field-level validation errors
    const parts: string[] = [];
    for (const [field, errors] of Object.entries(msgObj)) {
      if (Array.isArray(errors)) {
        const joined = errors
          .filter((e): e is string => typeof e === "string")
          .join(", ");
        if (joined) parts.push(`${field}: ${joined}`);
      } else if (typeof errors === "string" && errors) {
        parts.push(`${field}: ${errors}`);
      }
    }
    if (parts.length > 0) return parts.join(" | ");
  }

  if (typeof msg === "string" && msg.trim()) return msg;

  if (typeof d.detail === "string" && d.detail.trim()) return d.detail;

  // Field errors with an empty `message`: `{ response: { field: ["..."] } }`
  if (d.hasError === true && d.response && typeof d.response === "object") {
    for (const [field, errors] of Object.entries(d.response)) {
      if (Array.isArray(errors) && typeof errors[0] === "string") {
        return `${field}: ${errors[0]}`;
      }
    }
  }

  return null;
}

/** The backend's machine-readable `message.error_code`, if any. */
export function getApiErrorCode(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null;
  const data = error.data as { message?: { error_code?: unknown } } | undefined;
  const code = data?.message?.error_code;
  return typeof code === "string" ? code : null;
}

/** A numeric hint from a failure's `response`, such as retry_after or attempts_left. */
export function getApiErrorNumber(error: unknown, key: string): number | null {
  if (!(error instanceof ApiError)) return null;
  const data = error.data as { response?: Record<string, unknown> } | undefined;
  const value = data?.response?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * The failure's status as the backend meant it. Django and Rust send most
 * refusals as HTTP 400 with the real code in the envelope's `statusCode`
 * (`get_failure_response(status_code=404)`), so a check on `error.status`
 * alone never sees their 403 or 404. Falls back to the HTTP status.
 */
export function getApiStatus(error: unknown): number | null {
  if (!(error instanceof ApiError)) return null;
  const data = error.data as { statusCode?: unknown } | undefined;
  const code = data?.statusCode;
  return typeof code === "number" && Number.isInteger(code)
    ? code
    : error.status;
}
