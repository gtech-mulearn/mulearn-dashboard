// src/api/errors.ts
// Shared API error utilities used by both client-side and server-side API gateways.

import { errorLogger } from "@/lib/error-handling/error-logging.service";
import { scrubUrl } from "@/lib/error-handling/scrub-url";
import { MAX_REQUEST_BODY_MB } from "../lib/constants/upload";

/**
 * What kind of failure an ApiError is, when the client can say more than its status. Shared by
 * issues 0022 (`timeout`), 0042 (`unavailable`), 0043 (`upload_too_large`, `rate_limited`) and
 * 0033 (`unsafe_path`: a path the gateways refuse to send, src/api/request-path.ts).
 */
export type ApiErrorKind =
  | "timeout"
  | "unavailable"
  | "upload_too_large"
  | "rate_limited"
  | "unsafe_path";

/** What the backend's envelope adds to an error (backend issue 0019). All optional. */
export interface ApiErrorDetails {
  /** A stable error code clients can branch on, such as `validation_error`. */
  code?: string;
  /** The backend's request id, for support and logs. */
  requestId?: string;
  /** The envelope's own `statusCode` (`1000` for a token failure). */
  statusCode?: number;
  /** The endpoint that failed. */
  endpoint?: string;
  /** Field errors from `message.fields`, nested ones under dotted keys (`address.city`). */
  fieldErrors?: Record<string, string[]>;
  /** What kind of failure this is, when the client knows (see ApiErrorKind). */
  kind?: ApiErrorKind;
  /** For a 429: seconds to wait before trying again, from `Retry-After`. */
  retryAfter?: number;
}

export const DEFAULT_ERROR_MESSAGE = "Something went wrong. Please try again.";

/** The message for a request the gateways refuse to send (`kind: "unsafe_path"`): a retry can't help. */
export const UNSAFE_PATH_MESSAGE =
  "This request can't be sent: the address it was built from isn't valid.";

/** The message for a request body over the backend's limit, refused here or by nginx (413). */
export const UPLOAD_TOO_LARGE_MESSAGE = `This upload is too large (${MAX_REQUEST_BODY_MB} MB maximum)`;

/**
 * The message for a call that took too long: cut off by the client's own limit (src/api/client.ts),
 * or answered by the gateway with a 504 (issue 0022).
 */
export const TIMEOUT_MESSAGE = "This is taking too long. Please try again.";

/**
 * The message for a POST, PUT, PATCH or DELETE that took too long. Nothing stops the backend's
 * request when the client gives up, so the change may still be made: trying again blindly could
 * make it twice.
 */
export const MUTATION_TIMEOUT_MESSAGE =
  "This is taking longer than expected. It may still go through: check before trying again.";

/**
 * The message for a 502: nginx couldn't reach the app, or the app dropped the connection, during a
 * restart or when a worker died. It comes at once, so a query retries it as often as any other error.
 * nginx's own page says the same (code `bad_gateway`, backend issue 0033).
 */
export const UNAVAILABLE_MESSAGE =
  "The server is unavailable. Try again in a moment.";

/**
 * The message for a 502 to a POST, PUT, PATCH or DELETE: a worker that died part-way through may
 * already have made the change.
 */
export const MUTATION_UNAVAILABLE_MESSAGE =
  "The server stopped answering. It may still have gone through: check before trying again.";

/**
 * The gateway status handled as a timeout (issue 0022): nginx answers 504 when the app doesn't answer
 * in time (10 s on `/api/`, 30 s on admin paths, backend ADR-006). Each try can take that long, so a
 * query retries it once. nginx's own page carries the envelope, code `gateway_timeout`.
 */
const GATEWAY_TIMEOUT_STATUS = 504;

/** The gateway status handled as `unavailable`: see UNAVAILABLE_MESSAGE. */
const BAD_GATEWAY_STATUS = 502;

/**
 * The backend's code for a request it stopped at its deadline, a second before nginx would answer 504
 * (its 503 from building_blocks/request_deadline.py, issue 0033). It is a timeout like the gateway's,
 * and a query retries it once, not three times. Nothing was changed: the backend refuses a request of
 * any method that waited past its deadline before it ran, and stops a running one only when it is a
 * GET or HEAD that changed nothing (or a sign-in, which is safe to repeat). So even a mutation that
 * gets it can be tried again.
 */
const DEADLINE_EXCEEDED_CODE = "platform.deadline_exceeded";

/**
 * The message for a timeout of a call made with `method`. A GET or HEAD, and any call the backend
 * stopped at its deadline (`code`), can be tried again. Anything else may still go through, so an
 * unknown method gets that message too: it is the safe one.
 */
export function timeoutMessageFor(
  method: string | undefined,
  code?: string,
): string {
  return isRead(method) || code === DEADLINE_EXCEEDED_CODE
    ? TIMEOUT_MESSAGE
    : MUTATION_TIMEOUT_MESSAGE;
}

/** The message for a 502 to a call made with `method`; an unknown method gets the careful one. */
export function unavailableMessageFor(method: string | undefined): string {
  return isRead(method) ? UNAVAILABLE_MESSAGE : MUTATION_UNAVAILABLE_MESSAGE;
}

/**
 * The message a timeout or a 502 gets for a call made with `method`, whatever its body or a caller
 * says; undefined for any other error.
 */
export function gatewayMessageFor(
  error: ApiError,
  method: string | undefined,
): string | undefined {
  if (error.kind === "timeout") return timeoutMessageFor(method, error.code);
  if (error.kind === "unavailable" && error.status === BAD_GATEWAY_STATUS)
    return unavailableMessageFor(method);
  return undefined;
}

function isRead(method: string | undefined): boolean {
  const verb = method?.toUpperCase();
  return verb === "GET" || verb === "HEAD";
}

/**
 * The wait for a 429 whose `Retry-After` can't be read. The browser sees the header only when the
 * backend exposes it to CORS (its CORS_EXPOSE_HEADERS).
 */
export const DEFAULT_RETRY_AFTER_SECONDS = 30;

/** The longest wait shown or used: an absurd `Retry-After` never becomes a huge number. */
export const MAX_RETRY_AFTER_SECONDS = 3600;

/** The message for a 429 without one of its own. */
export function rateLimitedMessage(seconds: number): string {
  return `Too many attempts, try again in ${seconds} second${seconds === 1 ? "" : "s"}`;
}

/**
 * Seconds to wait from a `Retry-After` value: whole seconds, or an HTTP date. At least 1, so a
 * past date never says "0 seconds", and at most MAX_RETRY_AFTER_SECONDS;
 * DEFAULT_RETRY_AFTER_SECONDS when missing or unreadable.
 */
export function parseRetryAfter(
  value: string | null | undefined,
  now: number = Date.now(),
): number {
  const text = value?.trim();
  if (!text) return DEFAULT_RETRY_AFTER_SECONDS;
  if (/^\d+$/.test(text)) return clampWait(Number(text));
  // An HTTP date names its weekday and month; Date.parse alone would read "-5" as a year.
  const at = /[a-z]/i.test(text) ? Date.parse(text) : Number.NaN;
  if (Number.isNaN(at)) return DEFAULT_RETRY_AFTER_SECONDS;
  return clampWait(Math.ceil((at - now) / 1000));
}

function clampWait(seconds: number): number {
  return Math.min(MAX_RETRY_AFTER_SECONDS, Math.max(1, seconds));
}

/**
 * Represents an HTTP error from the API layer.
 * Thrown by both `apiClient` (client-side) and `serverApiClient` (server-side).
 */
export class ApiError extends Error {
  code?: string;
  requestId?: string;
  statusCode?: number;
  endpoint?: string;
  fieldErrors?: Record<string, string[]>;
  kind?: ApiErrorKind;
  retryAfter?: number;

  constructor(
    public status: number,
    public message: string,
    public data?: unknown,
    details: ApiErrorDetails = {},
  ) {
    super(message);
    this.code = details.code;
    this.requestId = details.requestId;
    this.statusCode = details.statusCode;
    this.endpoint = details.endpoint;
    this.fieldErrors = details.fieldErrors;
    this.kind = details.kind;
    this.retryAfter = details.retryAfter;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Flatten `message.fields` to dotted keys; non_field_errors are returned apart. */
function flattenFields(
  fields: Record<string, unknown>,
  prefix = "",
  out: Record<string, string[]> = {},
  nonField: string[] = [],
): { fieldErrors: Record<string, string[]>; nonField: string[] } {
  for (const [key, value] of Object.entries(fields)) {
    if (!prefix && key === "non_field_errors") {
      if (Array.isArray(value)) nonField.push(...value.map(String));
      continue;
    }
    const path = prefix ? `${prefix}.${key}` : key;
    if (Array.isArray(value)) {
      const messages = value.filter(
        (item): item is string => typeof item === "string",
      );
      if (messages.length > 0) out[path] = messages;
      value.forEach((item, index) => {
        if (isRecord(item))
          flattenFields(item, `${path}.${index}`, out, nonField);
      });
    } else if (isRecord(value)) {
      flattenFields(value, path, out, nonField);
    } else if (typeof value === "string") {
      out[path] = [value];
    }
  }
  return { fieldErrors: out, nonField };
}

/**
 * Build the ApiError for a failed response, from its status and parsed body.
 *
 * The message is taken as `extractDjangoMessage` does, so errors from today's envelopes keep
 * their messages exactly. When it finds none, the first non-field error is used, then the first
 * field error, then `fallback`. The envelope's `code`, `requestId` and `statusCode` are read when
 * present, and `message.fields` becomes `fieldErrors` (ADR-006, 06-backend-contract.md).
 *
 * A 413 gets `kind: "upload_too_large"`, and a 429 `kind: "rate_limited"` with `retryAfter` read
 * from the response's `headers` (issue 0043). Without a message of their own and without a
 * `fallback`, they say so instead of the generic message.
 *
 * A 504 gets `kind: "timeout"` and TIMEOUT_MESSAGE, whatever its body says (issue 0022), and so does
 * the backend's own deadline stop (code `platform.deadline_exceeded`). A 502 gets `kind: "unavailable"`
 * and UNAVAILABLE_MESSAGE. The envelope's `code` and `requestId` are still read: `kind` is the
 * client's view, `code` the backend's.
 */
export function parseApiError(
  status: number,
  data: unknown,
  endpoint?: string,
  fallback?: string,
  headers?: Headers,
): ApiError {
  const envelope = isRecord(data) ? data : null;
  const kind: ApiErrorKind | undefined =
    status === GATEWAY_TIMEOUT_STATUS ||
    envelope?.code === DEADLINE_EXCEEDED_CODE
      ? "timeout"
      : status === BAD_GATEWAY_STATUS
        ? "unavailable"
        : status === 413
          ? "upload_too_large"
          : status === 429
            ? "rate_limited"
            : undefined;
  const retryAfter =
    kind === "rate_limited"
      ? parseRetryAfter(headers?.get("Retry-After"))
      : undefined;
  // Without a message from the backend, a 413 or 429 says why it failed: that beats a caller's
  // generic fallback ("Please try again"). A caller's explicit message (toApiError's `message`)
  // still wins over everything.
  const lastResort =
    kind === "upload_too_large"
      ? UPLOAD_TOO_LARGE_MESSAGE
      : retryAfter !== undefined
        ? rateLimitedMessage(retryAfter)
        : (fallback ?? DEFAULT_ERROR_MESSAGE);
  const message =
    envelope && isRecord(envelope.message) ? envelope.message : null;
  const { fieldErrors, nonField } =
    message && isRecord(message.fields)
      ? flattenFields(message.fields)
      : { fieldErrors: {}, nonField: [] as string[] };
  const firstField = Object.values(fieldErrors)[0]?.[0];
  // A gateway's 504 says only that it gave up; the user needs to know it took too long. The
  // backend's deadline stop gets the same words, so every timeout reads alike. A 502 page (nginx's,
  // or a load balancer's HTML) says the server is unavailable.
  const text =
    kind === "timeout"
      ? TIMEOUT_MESSAGE
      : kind === "unavailable"
        ? UNAVAILABLE_MESSAGE
        : (extractDjangoMessage(data) ??
          nonField[0] ??
          firstField ??
          lastResort);
  return new ApiError(status, text, data, {
    code: typeof envelope?.code === "string" ? envelope.code : undefined,
    requestId:
      typeof envelope?.requestId === "string" ? envelope.requestId : undefined,
    statusCode:
      typeof envelope?.statusCode === "number"
        ? envelope.statusCode
        : undefined,
    // Without its query string, which can carry codes and ids that don't belong in reports.
    endpoint: endpoint?.split("?")[0],
    fieldErrors: Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined,
    kind,
    retryAfter,
  });
}

/**
 * The ApiError for a failed `authedFetch` response. Reads the body, unless the caller already
 * did and passes it as `data`. A caller with its own wording passes `message`, which wins, except
 * over a timeout's: a timed-out mutation must say it may still go through (timeoutMessageFor), so
 * the user doesn't send it twice. `method` is the call's; without it a timeout is taken for a
 * mutation's.
 */
export async function toApiError(
  response: Response,
  endpoint?: string,
  options: {
    data?: unknown;
    message?: string;
    fallback?: string;
    method?: string;
  } = {},
): Promise<ApiError> {
  const data =
    "data" in options ? options.data : await response.json().catch(() => null);
  const error = parseApiError(
    response.status,
    data,
    endpoint,
    options.fallback,
    response.headers,
  );
  const gateway = gatewayMessageFor(error, options.method);
  if (gateway !== undefined) {
    error.message = gateway;
  } else if (options.message !== undefined) {
    error.message = options.message;
  }
  return error;
}

/** Share of schema mismatches reported to the error-logging service (issue 0026). */
export const SCHEMA_MISMATCH_SAMPLE_RATE = 0.1;

const FIELD_NAME = /^[A-Za-z_]\w*$/;

/** The dotted field paths of zod-style issues, never their values. */
function issuePaths(issues: unknown): string[] {
  if (!Array.isArray(issues)) return [];
  const paths = issues.map((issue) => {
    const path = isRecord(issue) && Array.isArray(issue.path) ? issue.path : [];
    // Array indices and record keys (which can be ids or emails) become "*", so one drift
    // across many rows is one path.
    return path.length > 0
      ? path
          .map((part) =>
            typeof part === "string" && FIELD_NAME.test(part) ? part : "*",
          )
          .join(".")
      : "(root)";
  });
  return [...new Set(paths)];
}

/**
 * Log an API response/schema validation mismatch.
 *
 * In development the full issues go to the console. Everywhere, a 10% sample is reported to the
 * error-logging service with the endpoint (no query string, ids replaced) and the failing field
 * paths, never the values, so silent backend shape drift shows up in error reports. The gateways
 * still return the raw payload by default (lenient), but callers can opt into strict mode
 * (`strictSchema: true`) to turn a mismatch into an `ApiError`. See src/api/client.ts / server.ts.
 */
export function logSchemaMismatch(endpoint: string, issues: unknown): void {
  if (process.env.NODE_ENV === "development") {
    console.error(`⚠️ API schema mismatch [${endpoint}]`, issues);
  }
  if (Math.random() >= SCHEMA_MISMATCH_SAMPLE_RATE) return;
  const safeEndpoint = scrubUrl(endpoint);
  errorLogger.logError(new Error(`API schema mismatch: ${safeEndpoint}`), {
    endpoint: safeEndpoint,
    fields: issuePaths(issues),
  });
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
