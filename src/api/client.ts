// src/api/client.ts
// Client-side API gateways. The browser calls the Django backend DIRECTLY and
// attaches Authorization: Bearer <accessToken cookie>. Token expiry triggers a
// client-side refresh + one retry. See
// docs/superpowers/specs/2026-06-20-remove-bff-proxy-design.md.
// ─────────────────────────────────────────────────────────────────────────────
// publicApiClient  → no auth header
// apiClient        → attaches Bearer token, refreshes on expiry, redirects when the
//                    refresh is refused (a refresh that can't be done throws, and keeps
//                    the session: src/api/refresh.client.ts)
// authedFetch      → raw fetch with Bearer + refresh-retry (for multipart callers)
// ─────────────────────────────────────────────────────────────────────────────

import type { z } from "zod";
import { env } from "../../config/env";
import { authStore } from "../lib/auth";
import { MAX_REQUEST_BODY_MB } from "../lib/constants/upload";
import {
  ApiError,
  gatewayMessageFor,
  logSchemaMismatch,
  parseApiError,
  timeoutMessageFor,
  UPLOAD_TOO_LARGE_MESSAGE,
} from "./errors";
import { gatewayHeaders } from "./headers";
import { refreshAccessToken } from "./refresh.client";
import { assertRequestPath } from "./request-path";

// Re-export so existing `import { ApiError } from "@/api/client"` still works.
export { ApiError, parseApiError, toApiError } from "./errors";

const API_BASE = env.NEXT_PUBLIC_DJANGO_API_URL;

const BASE_HEADERS: Record<string, string> = {
  "Content-Type": "application/json",
};

/** Detect a token-expiry response (mirrors the old BFF proxy logic). */
function isTokenExpired(status: number, data: unknown): boolean {
  if (status === 401) return true;
  if (
    data &&
    typeof data === "object" &&
    "statusCode" in data &&
    (data as { statusCode: number }).statusCode === 1000
  ) {
    return true;
  }
  if (data && typeof data === "object" && "message" in data) {
    const msg = data as { message?: { general?: (string | unknown)[] } };
    return (
      msg.message?.general?.some(
        (m) =>
          typeof m === "string" &&
          (m.toLowerCase().includes("token expired") ||
            m.toLowerCase().includes("token invalid") ||
            m.toLowerCase().includes("invalid token")),
      ) === true
    );
  }
  return false;
}

const MAX_REQUEST_BODY_BYTES = MAX_REQUEST_BODY_MB * 1024 * 1024;

function isFormData(body: unknown): body is FormData {
  return typeof FormData !== "undefined" && body instanceof FormData;
}

/** The bytes of a FormData's files and blobs. Text fields are small and not counted. */
function formDataBytes(body: FormData): number {
  let bytes = 0;
  for (const value of body.values()) {
    if (typeof value !== "string") bytes += value.size;
  }
  return bytes;
}

/**
 * Refuse a FormData whose files and blobs add up to more than the backend's body limit, before
 * it is sent (issue 0043): nginx would answer 413 only after the whole upload. Every value is
 * counted, not just the first file.
 */
function assertUploadWithinLimit(body: unknown, endpoint: string): void {
  if (!isFormData(body)) return;
  if (formDataBytes(body) > MAX_REQUEST_BODY_BYTES) {
    throw new ApiError(413, UPLOAD_TOO_LARGE_MESSAGE, undefined, {
      kind: "upload_too_large",
      endpoint: endpoint.split("?")[0],
    });
  }
}

// ─── Timeouts (issue 0022) ───────────────────────────────────────────────────
// nginx will cut reads at 10 s on `/api/` and at 30 s on admin paths (backend ADR-006, issue
// 0033). The client's limits sit a little above those, so the backend answers first when it can.
// Like nginx's, a limit is on silence: it starts again when the headers arrive and at every chunk
// of the body, so a response that keeps arriving is never cut off.
//
// The limits are off unless NEXT_PUBLIC_CLIENT_TIMEOUTS is "on" (config/env.ts): until nginx serves
// the API (backend issues 0045 and 0047), a read can take longer than 12 s and still work. A 504 is
// a timeout either way, and a 502 says the server is unavailable (src/api/errors.ts).

const CLIENT_TIMEOUTS_ON = env.NEXT_PUBLIC_CLIENT_TIMEOUTS === "on";

/** The limit for a GET outside the long paths: a little more than nginx's 10 s on `/api/`. */
export const DEFAULT_TIMEOUT_MS = 12_000;

/**
 * The limit a little more than nginx's 30 s on admin paths. The default on every long path and for
 * every JSON mutation, and passed as `timeoutMs` by known long calls (blob downloads, exports,
 * reports) to document them.
 */
export const LONG_CALL_TIMEOUT_MS = 32_000;

/**
 * The least an upload (a FormData body) is allowed when the call sets no limit; a large one is
 * allowed more (uploadTimeoutMs). nginx's read limit starts only once the body has arrived.
 */
export const UPLOAD_TIMEOUT_MS = 120_000;

/** The slowest upload allowed for: 32 KB/s, about 260 kbps. */
const UPLOAD_MIN_BYTES_PER_SECOND = 32 * 1024;

/** The longest delay setTimeout keeps; a longer one fires at once. */
const MAX_TIMER_MS = 2 ** 31 - 1;

/**
 * The paths where nginx allows 30 s, by prefix (the admin map in the backend's
 * deploy/nginx/mulearn.conf, issue 0033). The client allows 32 s on all of `/api/v1/dashboard/`, so it
 * never gives up before nginx does there; on the other dashboard paths nginx answers 504 at 10 s.
 * The public LC report CSVs are the map's only paths outside it.
 */
const LONG_PATH_PREFIXES = [
  "/api/v1/dashboard/",
  "/api/v1/public/lc-report/csv/",
  "/api/v1/public/lc-enrollment/csv/",
] as const;

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** An upload's limit: the time to send its files at the slowest speed allowed for, plus 32 s. */
function uploadTimeoutMs(bytes: number): number {
  const sending = Math.ceil((bytes / UPLOAD_MIN_BYTES_PER_SECOND) * 1000);
  return Math.max(UPLOAD_TIMEOUT_MS, LONG_CALL_TIMEOUT_MS + sending);
}

/** The limit for a call that sets no `timeoutMs`; `uploadBytes` is null unless it sends a form. */
function defaultTimeoutMs(
  endpoint: string,
  method: Method,
  uploadBytes: number | null,
): number {
  if (uploadBytes !== null) return uploadTimeoutMs(uploadBytes);
  if (
    method !== "GET" ||
    LONG_PATH_PREFIXES.some((prefix) => endpoint.startsWith(prefix))
  ) {
    return LONG_CALL_TIMEOUT_MS;
  }
  return DEFAULT_TIMEOUT_MS;
}

function timeoutError(endpoint: string, method: Method): ApiError {
  // 504, as the gateway would answer: status checks treat it as the server failure it stands for.
  // A mutation may still go through, and says so (timeoutMessageFor).
  return new ApiError(504, timeoutMessageFor(method), undefined, {
    kind: "timeout",
    endpoint: endpoint.split("?")[0],
  });
}

/**
 * Runs one attempt under its own limit, and clears the timer however the attempt settles. At the
 * limit the fetch is aborted, and the attempt fails with a timeout ApiError even if its body read
 * swallowed the abort or never settles. `restart` starts the limit again: the body readers call it
 * when the headers arrive and as each chunk arrives, so only silence is limited, as nginx limits the
 * time between reads. With the limits off (CLIENT_TIMEOUTS_ON), the attempt just runs.
 */
async function withTimeout<R>(
  timeoutMs: number,
  onTimeout: () => ApiError,
  attempt: (signal: AbortSignal, restart: () => void) => Promise<R>,
): Promise<R> {
  const controller = new AbortController();
  if (!CLIENT_TIMEOUTS_ON) return attempt(controller.signal, () => {});
  const limit = Number.isFinite(timeoutMs)
    ? Math.min(Math.max(timeoutMs, 0), MAX_TIMER_MS)
    : MAX_TIMER_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let fail: (error: ApiError) => void = () => {};
  const deadline = new Promise<never>((_resolve, reject) => {
    fail = reject;
  });
  const restart = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      // Rejected before the abort, so the race settles with the timeout, not the AbortError.
      fail(onTimeout());
      controller.abort();
    }, limit);
  };
  restart();
  try {
    return await Promise.race([attempt(controller.signal, restart), deadline]);
  } finally {
    clearTimeout(timer);
  }
}

/** Reads a body to its end, starting the limit again at every chunk. */
async function readChunks(
  body: ReadableStream<Uint8Array>,
  restart: () => void,
): Promise<Uint8Array[]> {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return chunks;
    chunks.push(value);
    restart();
  }
}

/**
 * Reads a download's body. The limit starts again now that the headers are here, and at every
 * chunk, so a large or slow download that keeps arriving is never cut off.
 */
async function readBlob(res: Response, restart: () => void): Promise<Blob> {
  restart();
  if (!res.body) return res.blob();
  const chunks = await readChunks(res.body, restart);
  return new Blob(chunks as BlobPart[], {
    type: res.headers.get("Content-Type") ?? "",
  });
}

/**
 * Reads a JSON body, or null when it isn't JSON or can't be read, as `res.json().catch(() => null)`
 * would. The limit starts again now that the headers are here, and at every chunk, so a large
 * answer on a slow connection is never cut off while it keeps arriving.
 */
async function readJson(res: Response, restart: () => void): Promise<unknown> {
  restart();
  if (!res.body) return res.json().catch(() => null);
  try {
    const decoder = new TextDecoder();
    let text = "";
    for (const chunk of await readChunks(res.body, restart)) {
      text += decoder.decode(chunk, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch {
    return null;
  }
}

function redirectToLogin() {
  if (typeof window !== "undefined") {
    window.location.href = "/login";
  }
}

interface RequestOptions<T> {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  schema?: z.ZodSchema<T>;
  headers?: HeadersInit;
  responseType?: "json" | "blob";
  /** When true, sends body as FormData (no JSON.stringify, no Content-Type). */
  isFormData?: boolean;
  /** When true, a 403 throws ApiError instead of the auth flow. */
  skipAuthRedirectOn403?: boolean;
  /** When true, a Zod parse failure throws instead of returning raw. */
  strictSchema?: boolean;
  /**
   * How long each attempt may wait for its headers, and then how long its body may stay silent,
   * before it is aborted with a timeout ApiError. Defaults to uploadTimeoutMs for a FormData body
   * (at least UPLOAD_TIMEOUT_MS), LONG_CALL_TIMEOUT_MS on the long paths and for any other mutation,
   * and DEFAULT_TIMEOUT_MS otherwise. Known long calls pass LONG_CALL_TIMEOUT_MS. Ignored while the
   * client's limits are off (NEXT_PUBLIC_CLIENT_TIMEOUTS).
   */
  timeoutMs?: number;
  /**
   * When true, this POST or PUT only reads (a lookup that sends its filters as a body): it gets a
   * GET's limit, and its timeout says to try again rather than that it may still go through.
   */
  readsOnly?: boolean;
}

type ClientOptions = {
  headers?: HeadersInit;
  responseType?: "json" | "blob";
  isFormData?: boolean;
  skipAuthRedirectOn403?: boolean;
  strictSchema?: boolean;
  /** See RequestOptions.timeoutMs. */
  timeoutMs?: number;
  /** See RequestOptions.readsOnly. */
  readsOnly?: boolean;
};

/** A signal that aborts when either of two does, with that one's reason. */
function eitherSignal(a: AbortSignal, b: AbortSignal): AbortSignal {
  if (typeof AbortSignal.any === "function") return AbortSignal.any([a, b]);
  const controller = new AbortController();
  for (const signal of [a, b]) {
    if (signal.aborted) {
      controller.abort(signal.reason);
      break;
    }
    signal.addEventListener("abort", () => controller.abort(signal.reason), {
      once: true,
    });
  }
  return controller.signal;
}

/**
 * Raw authenticated fetch with Bearer + one refresh-retry on 401.
 * Used by multipart callers that manage their own body/error parsing.
 *
 * Each attempt has the limit `request()` would give it (issue 0022), until its headers arrive: the
 * caller reads the body itself, without one.
 */
export async function authedFetch(
  endpoint: string,
  init: RequestInit,
): Promise<Response> {
  assertRequestPath(endpoint);
  assertUploadWithinLimit(init.body, endpoint);
  const url = `${API_BASE}${endpoint}`;
  const method = (init.method?.toUpperCase() ?? "GET") as Method;
  const timeoutMs = defaultTimeoutMs(
    endpoint,
    method,
    isFormData(init.body) ? formDataBytes(init.body) : null,
  );
  const withAuth = (
    token: string | undefined,
    signal: AbortSignal,
  ): RequestInit => ({
    ...init,
    headers: gatewayHeaders({}, init.headers, token),
    cache: "no-store",
    // A caller's own signal still aborts the call.
    signal: init.signal ? eitherSignal(init.signal, signal) : signal,
  });
  // One attempt, and for a failure a peek at its body (via clone(), so the caller can still read
  // the original) to see whether the token expired. The peek reads as request() does: the limit
  // starts again when the headers arrive and at every chunk, so an error body that keeps arriving
  // isn't turned into a timeout.
  const send = (token: string | undefined) =>
    withTimeout(
      timeoutMs,
      () => timeoutError(endpoint, method),
      async (signal, restart) => {
        const res = await fetch(url, withAuth(token, signal));
        const peeked = res.ok ? null : await readJson(res.clone(), restart);
        return { res, peeked };
      },
    );

  const sentToken = authStore.getAccessToken();
  let { res, peeked } = await send(sentToken);
  if (!res.ok) {
    if (isTokenExpired(res.status, peeked)) {
      const newToken = await refreshAccessToken(sentToken);
      if (newToken) {
        ({ res } = await send(newToken));
      } else {
        await authStore.clearTokens();
        redirectToLogin();
        throw new ApiError(401, "Session expired");
      }
    }
  }
  return res;
}

async function request<T>(
  endpoint: string,
  options: RequestOptions<T> & { authenticated: boolean },
): Promise<T> {
  assertRequestPath(endpoint);
  const sendsForm = options.isFormData === true;
  if (sendsForm) assertUploadWithinLimit(options.body, endpoint);
  const requestHeaders: Record<string, string> = sendsForm
    ? {}
    : { ...BASE_HEADERS };

  // A lookup sent as a POST or PUT is limited and worded as the read it is.
  const callKind: Method = options.readsOnly ? "GET" : options.method;
  const timeoutMs =
    options.timeoutMs ??
    defaultTimeoutMs(
      endpoint,
      callKind,
      sendsForm
        ? isFormData(options.body)
          ? formDataBytes(options.body)
          : 0
        : null,
    );
  const wantsBlob = options.responseType === "blob";

  // The ApiError for a failed response. A gateway timeout or 502 on a mutation says it may still go
  // through, like the client's own timeout; the backend's deadline stop changed nothing, and doesn't.
  const failure = (res: Response, data: unknown, status = res.status) => {
    const error = parseApiError(status, data, endpoint, undefined, res.headers);
    error.message = gatewayMessageFor(error, callKind) ?? error.message;
    return error;
  };

  // One attempt: the fetch and its body read, limited until the headers arrive and then while the
  // body is silent. A successful blob download reads a Blob; everything else reads JSON (or null when
  // the body isn't JSON).
  const send = (token: string | undefined) =>
    withTimeout(
      timeoutMs,
      () => timeoutError(endpoint, callKind),
      async (signal, restart) => {
        const res = await fetch(`${API_BASE}${endpoint}`, {
          method: options.method,
          // `token` is undefined for a call without the session (sentToken below).
          headers: gatewayHeaders(requestHeaders, options.headers, token),
          body: sendsForm
            ? (options.body as FormData)
            : options.body
              ? JSON.stringify(options.body)
              : undefined,
          cache: "no-store",
          signal,
        });
        if (wantsBlob && res.ok) {
          return { res, data: null, blob: await readBlob(res, restart) };
        }
        const data = await readJson(res, restart);
        return { res, data, blob: undefined };
      },
    );

  // Kept for the refresh: it checks whether this token was replaced while the request was out.
  const sentToken = options.authenticated
    ? authStore.getAccessToken()
    : undefined;
  // A timed-out attempt throws here, before any token check, so it never triggers a refresh.
  let { res, data: rawData, blob } = await send(sentToken);

  // ── Blob branch ───────────────────────────────────────────
  if (wantsBlob) {
    if (res.ok) return blob as T;

    if (options.authenticated && isTokenExpired(res.status, rawData)) {
      const newToken = await refreshAccessToken(sentToken);
      if (newToken) {
        ({ res, data: rawData, blob } = await send(newToken));
        if (res.ok) return blob as T;
      }
      if (!newToken || isTokenExpired(res.status, rawData)) {
        await authStore.clearTokens();
        redirectToLogin();
        throw new ApiError(401, "Session expired", rawData);
      }
    }
    throw failure(res, rawData);
  }

  // ── JSON branch ───────────────────────────────────────────
  // Token-expiry → refresh + retry once
  if (options.authenticated && isTokenExpired(res.status, rawData)) {
    const newToken = await refreshAccessToken(sentToken);
    if (newToken) {
      ({ res, data: rawData } = await send(newToken));
    }
    if (!newToken || isTokenExpired(res.status, rawData)) {
      await authStore.clearTokens();
      redirectToLogin();
      throw new ApiError(401, "Session expired", rawData);
    }
  }

  // Permission 403 (not token expiry) — throw as normal error
  if (res.status === 403 && options.skipAuthRedirectOn403) {
    throw failure(res, rawData, 403);
  }

  // Business error (hasError true even on 200)
  if (
    rawData &&
    typeof rawData === "object" &&
    "hasError" in rawData &&
    rawData.hasError === true
  ) {
    const error = failure(res, rawData);
    const backendMsg = error.message;
    if (process.env.NODE_ENV === "development") {
      console.error(
        `[API Client] Business error: [Status ${res.status}] ${endpoint}\nMessage: ${backendMsg}`,
        rawData,
      );
    }
    throw error;
  }

  if (!res.ok) {
    const error = failure(res, rawData);
    const backendMsg = error.message;
    if (process.env.NODE_ENV === "development") {
      console.error(
        `[API Client] HTTP error: [Status ${res.status}] ${endpoint}\nMessage: ${backendMsg}`,
        rawData,
      );
    }
    throw error;
  }

  if (options.schema) {
    const parsed = options.schema.safeParse(rawData);
    if (!parsed.success) {
      logSchemaMismatch(endpoint, parsed.error.issues);
      if (options.strictSchema) {
        throw new ApiError(
          res.status,
          `Schema validation failed: ${endpoint}`,
          rawData,
        );
      }
      return rawData as T;
    }
    return parsed.data;
  }

  // Unwrap Django response wrapper
  const data =
    rawData && typeof rawData === "object" && "response" in rawData
      ? rawData.response
      : rawData;

  return data as T;
}

/**
 * The five methods, sending the session or not. The options come first, so no value passed as
 * options (one typed wider than ClientOptions) can change the method or whether the session is sent.
 */
function createGateway(authenticated: boolean) {
  return {
    get: <T>(
      endpoint: string,
      schema?: z.ZodSchema<T>,
      options?: ClientOptions,
    ) =>
      request<T>(endpoint, {
        ...options,
        method: "GET",
        schema,
        authenticated,
      }),
    post: <T>(
      endpoint: string,
      body: unknown,
      schema?: z.ZodSchema<T>,
      options?: ClientOptions,
    ) =>
      request<T>(endpoint, {
        ...options,
        method: "POST",
        body,
        schema,
        authenticated,
      }),
    put: <T>(
      endpoint: string,
      body: unknown,
      schema?: z.ZodSchema<T>,
      options?: ClientOptions,
    ) =>
      request<T>(endpoint, {
        ...options,
        method: "PUT",
        body,
        schema,
        authenticated,
      }),
    patch: <T>(
      endpoint: string,
      body: unknown,
      schema?: z.ZodSchema<T>,
      options?: ClientOptions,
    ) =>
      request<T>(endpoint, {
        ...options,
        method: "PATCH",
        body,
        schema,
        authenticated,
      }),
    delete: <T>(
      endpoint: string,
      body?: unknown,
      schema?: z.ZodSchema<T>,
      options?: ClientOptions,
    ) =>
      request<T>(endpoint, {
        ...options,
        method: "DELETE",
        body,
        schema,
        authenticated,
      }),
  };
}

/** Public gateway — no auth header. */
export const publicApiClient = createGateway(false);

/** Private gateway — attaches Bearer token, refreshes on expiry. */
export const apiClient = createGateway(true);
