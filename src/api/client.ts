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
  logSchemaMismatch,
  MUTATION_TIMEOUT_MESSAGE,
  parseApiError,
  TIMEOUT_MESSAGE,
  UPLOAD_TOO_LARGE_MESSAGE,
} from "./errors";
import { refreshAccessToken } from "./refresh.client";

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

/**
 * Refuse a FormData whose files and blobs add up to more than the backend's body limit, before
 * it is sent (issue 0043): nginx would answer 413 only after the whole upload. Every value is
 * counted, not just the first file. Text fields are small and not counted.
 */
function assertUploadWithinLimit(body: unknown, endpoint: string): void {
  if (typeof FormData === "undefined" || !(body instanceof FormData)) return;
  let bytes = 0;
  for (const value of body.values()) {
    if (typeof value !== "string") bytes += value.size;
  }
  if (bytes > MAX_REQUEST_BODY_BYTES) {
    throw new ApiError(413, UPLOAD_TOO_LARGE_MESSAGE, undefined, {
      kind: "upload_too_large",
      endpoint: endpoint.split("?")[0],
    });
  }
}

// ─── Timeouts (issue 0022) ───────────────────────────────────────────────────
// nginx will cut reads at 10 s on `/api/` and at 30 s on admin paths (backend ADR-006, issue
// 0033). The client's limits sit a little above those, so the backend answers first when it can.

/** The limit for a GET outside `/api/v1/dashboard/`: a little more than nginx's 10 s on `/api/`. */
export const DEFAULT_TIMEOUT_MS = 12_000;

/**
 * The limit a little more than nginx's 30 s on admin paths. The default for every call under
 * `/api/v1/dashboard/` (mirroring the nginx map) and for every JSON mutation, and passed as
 * `timeoutMs` by known long calls (blob downloads, exports, reports) to document them.
 */
export const LONG_CALL_TIMEOUT_MS = 32_000;

/**
 * The limit for a FormData body (uploads and bulk imports) when the call sets none. Sending the body
 * can take a long time on a slow connection, and nginx's read limit only starts once the body has
 * arrived. 120 s allows a 10 MB upload at about 0.9 Mbps, or about 1.1 Mbps with the 30 s admin
 * limit on top.
 */
export const UPLOAD_TIMEOUT_MS = 120_000;

/** Admin paths, where nginx allows 30 s (backend issue 0033's map). */
const ADMIN_PATH_PREFIX = "/api/v1/dashboard/";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** The limit for a call that sets no `timeoutMs`. */
function defaultTimeoutMs(
  endpoint: string,
  method: Method,
  isFormData: boolean,
): number {
  if (isFormData) return UPLOAD_TIMEOUT_MS;
  if (method !== "GET" || endpoint.startsWith(ADMIN_PATH_PREFIX)) {
    return LONG_CALL_TIMEOUT_MS;
  }
  return DEFAULT_TIMEOUT_MS;
}

/** The timeout message for a method: a mutation may still go through. */
function timeoutMessage(method: Method): string {
  return method === "GET" ? TIMEOUT_MESSAGE : MUTATION_TIMEOUT_MESSAGE;
}

function timeoutError(endpoint: string, method: Method): ApiError {
  // 504, as the gateway would answer: status checks treat it as the server failure it stands for.
  return new ApiError(504, timeoutMessage(method), undefined, {
    kind: "timeout",
    endpoint: endpoint.split("?")[0],
  });
}

/**
 * Runs one attempt under its own limit, and clears the timer however the attempt settles. At the
 * limit the fetch is aborted, and the attempt fails with a timeout ApiError even if its body read
 * swallowed the abort or never settles. `restart` starts the limit again: a download calls it as
 * each chunk arrives, so only silence is limited, as nginx limits the time between reads.
 */
async function withTimeout<R>(
  timeoutMs: number,
  onTimeout: () => ApiError,
  attempt: (signal: AbortSignal, restart: () => void) => Promise<R>,
): Promise<R> {
  const controller = new AbortController();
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
    }, timeoutMs);
  };
  restart();
  try {
    return await Promise.race([attempt(controller.signal, restart), deadline]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Reads a download's body, starting the limit again at every chunk, so a large or slow download
 * that keeps arriving is never cut off.
 */
async function readBlob(res: Response, restart: () => void): Promise<Blob> {
  restart();
  if (!res.body) return res.blob();
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    restart();
  }
  return new Blob(chunks as BlobPart[], {
    type: res.headers.get("Content-Type") ?? "",
  });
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
   * How long each attempt may take before it is aborted with a timeout ApiError; for a blob
   * download, how long until its headers and then how long its body may stay silent. Defaults to
   * UPLOAD_TIMEOUT_MS for a FormData body, LONG_CALL_TIMEOUT_MS under `/api/v1/dashboard/` and for
   * any other mutation, and DEFAULT_TIMEOUT_MS otherwise. Known long calls pass
   * LONG_CALL_TIMEOUT_MS.
   */
  timeoutMs?: number;
}

type ClientOptions = {
  headers?: HeadersInit;
  responseType?: "json" | "blob";
  isFormData?: boolean;
  skipAuthRedirectOn403?: boolean;
  strictSchema?: boolean;
  /** See RequestOptions.timeoutMs. */
  timeoutMs?: number;
};

/**
 * Raw authenticated fetch with Bearer + one refresh-retry on 401.
 * Used by multipart callers that manage their own body/error parsing.
 */
export async function authedFetch(
  endpoint: string,
  init: RequestInit,
): Promise<Response> {
  assertUploadWithinLimit(init.body, endpoint);
  const url = `${API_BASE}${endpoint}`;
  const withAuth = (token: string | undefined): RequestInit => ({
    ...init,
    headers: {
      ...(init.headers ?? {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    cache: "no-store",
  });

  const sentToken = authStore.getAccessToken();
  let res = await fetch(url, withAuth(sentToken));
  if (!res.ok) {
    // Peek the body via clone() so the caller can still read the original.
    const peeked = await res
      .clone()
      .json()
      .catch(() => null);
    if (isTokenExpired(res.status, peeked)) {
      const newToken = await refreshAccessToken(sentToken);
      if (newToken) {
        res = await fetch(url, withAuth(newToken));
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
  const isFormData = options.isFormData === true;
  if (isFormData) assertUploadWithinLimit(options.body, endpoint);
  const requestHeaders: Record<string, string> = isFormData
    ? {}
    : { ...BASE_HEADERS };

  const timeoutMs =
    options.timeoutMs ?? defaultTimeoutMs(endpoint, options.method, isFormData);
  const wantsBlob = options.responseType === "blob";

  // The ApiError for a failed response. A gateway timeout on a mutation says it may still go
  // through, like the client's own timeout.
  const failure = (res: Response, data: unknown, status = res.status) => {
    const error = parseApiError(status, data, endpoint, undefined, res.headers);
    if (error.kind === "timeout")
      error.message = timeoutMessage(options.method);
    return error;
  };

  // One attempt: the fetch and its body read. A successful blob download is limited until its
  // headers arrive and then while its body is silent; everything else reads JSON (or null when the
  // body isn't JSON), with the fetch and the read under one limit.
  const send = (token: string | undefined) =>
    withTimeout(
      timeoutMs,
      () => timeoutError(endpoint, options.method),
      async (signal, restart) => {
        const res = await fetch(`${API_BASE}${endpoint}`, {
          method: options.method,
          headers: {
            ...requestHeaders,
            ...(options.authenticated && token
              ? { Authorization: `Bearer ${token}` }
              : {}),
            ...options.headers,
          },
          body: isFormData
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
        const data: unknown = await res.json().catch(() => null);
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

function createGateway(authenticated: boolean) {
  return {
    get: <T>(
      endpoint: string,
      schema?: z.ZodSchema<T>,
      options?: ClientOptions,
    ) =>
      request<T>(endpoint, {
        method: "GET",
        schema,
        authenticated,
        ...options,
      }),
    post: <T>(
      endpoint: string,
      body: unknown,
      schema?: z.ZodSchema<T>,
      options?: ClientOptions,
    ) =>
      request<T>(endpoint, {
        method: "POST",
        body,
        schema,
        authenticated,
        ...options,
      }),
    put: <T>(
      endpoint: string,
      body: unknown,
      schema?: z.ZodSchema<T>,
      options?: ClientOptions,
    ) =>
      request<T>(endpoint, {
        method: "PUT",
        body,
        schema,
        authenticated,
        ...options,
      }),
    patch: <T>(
      endpoint: string,
      body: unknown,
      schema?: z.ZodSchema<T>,
      options?: ClientOptions,
    ) =>
      request<T>(endpoint, {
        method: "PATCH",
        body,
        schema,
        authenticated,
        ...options,
      }),
    delete: <T>(
      endpoint: string,
      body?: unknown,
      schema?: z.ZodSchema<T>,
      options?: ClientOptions,
    ) =>
      request<T>(endpoint, {
        method: "DELETE",
        body,
        schema,
        authenticated,
        ...options,
      }),
  };
}

/** Public gateway — no auth header. */
export const publicApiClient = createGateway(false);

/** Private gateway — attaches Bearer token, refreshes on expiry. */
export const apiClient = createGateway(true);
