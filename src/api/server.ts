// src/api/server.ts
// Server-side API gateways — mirrors client.ts pattern for Server Components / Route Handlers.
// ─────────────────────────────────────────────────────────────────────────────
// publicServerClient  → no auth, for unauthenticated endpoints
// serverApiClient     → attaches Bearer token from cookies
// ─────────────────────────────────────────────────────────────────────────────
// ⚠️  This file must only be imported from Server Components / Route Handlers.

import { cookies } from "next/headers";
import type { z } from "zod";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  setServerAccessToken,
} from "@/lib/auth/token-cookies";
import { getBaseUrl } from "./base-url.server";
import {
  ApiError,
  gatewayMessageFor,
  logSchemaMismatch,
  parseApiError,
} from "./errors";
import { refreshAccessTokenServer } from "./refresh.server";

// ─── URL + Headers ──────────────────────────────────────────────────────────

if (process.env.NODE_ENV === "production" && !process.env.BACKEND_URL) {
  console.warn(
    "[server] BACKEND_URL is not set — falling back to NEXT_PUBLIC_DJANGO_API_URL. " +
      "Set BACKEND_URL to an internal VPC endpoint for better performance and security.",
  );
}

const BASE_HEADERS: Record<string, string> = {
  "Content-Type": "application/json",
};

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { ...BASE_HEADERS };

  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE.name)?.value;
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  return headers;
}

/**
 * A new access token after the backend refused the one in the cookies, or null when the session
 * is over (no refresh token, or the backend refused it). Throws the ApiError of a refresh that
 * couldn't be done (kind "unavailable" or "rate_limited"), so the caller shows a retry instead of
 * signing the user out (issue 0042).
 */
async function refreshAndSetToken(): Promise<string | null> {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE.name)?.value;

  if (!refreshToken) return null;

  const outcome = await refreshAccessTokenServer(refreshToken);
  if (outcome.status === "unavailable") throw outcome.error;
  if (outcome.status === "refused") return null;

  try {
    // Same options as sign-in (lib/auth/token-cookies.ts). Throws in a
    // Server Component, where cookies are read-only; that counts as a failed
    // refresh, as before.
    setServerAccessToken(cookieStore, outcome.accessToken);
    return outcome.accessToken;
  } catch {
    return null;
  }
}

// ─── Request options ────────────────────────────────────────────────────────

interface RequestOptions<T> {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  schema?: z.ZodSchema<T>;
  headers?: HeadersInit;
  next?: NextFetchRequestConfig;
  /**
   * When true, a Zod schema-parse failure throws an `ApiError` instead of
   * returning the unvalidated raw payload. Default is lenient (returns raw,
   * but the mismatch is always logged).
   */
  strictSchema?: boolean;
}

type ServerOptions = {
  headers?: HeadersInit;
  next?: NextFetchRequestConfig;
  /** See RequestOptions.strictSchema */
  strictSchema?: boolean;
};

// ─── Core request fn ────────────────────────────────────────────────────────

/**
 * The error for a failed response. A 504 or 502 gets the gateway's message for the method, as in
 * the browser client: a write that timed out may still go through, so it isn't "try again".
 */
function failure(
  res: Response,
  data: unknown,
  endpoint: string,
  method: string,
): ApiError {
  const error = parseApiError(
    res.status,
    data,
    endpoint,
    undefined,
    res.headers,
  );
  error.message = gatewayMessageFor(error, method) ?? error.message;
  return error;
}

async function request<T>(
  endpoint: string,
  options: RequestOptions<T> & { authenticated: boolean },
): Promise<T> {
  const res = await fetch(`${getBaseUrl()}${endpoint}`, {
    method: options.method,
    headers: {
      ...(options.authenticated ? await getAuthHeaders() : BASE_HEADERS),
      ...options.headers,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    next: options.next,
  });

  const rawData = await res.json().catch(() => null);

  if (!res.ok) {
    if ((res.status === 401 || res.status === 403) && options.authenticated) {
      const newAccessToken = await refreshAndSetToken();

      if (newAccessToken) {
        const retryRes = await fetch(`${getBaseUrl()}${endpoint}`, {
          method: options.method,
          headers: {
            ...(options.authenticated ? await getAuthHeaders() : BASE_HEADERS),
            Authorization: `Bearer ${newAccessToken}`,
            ...options.headers,
          },
          body: options.body ? JSON.stringify(options.body) : undefined,
          next: options.next,
        });

        const retryData = await retryRes.json().catch(() => null);

        if (retryRes.ok) {
          if (options.schema) {
            const parsed = options.schema.safeParse(retryData);
            if (!parsed.success) {
              logSchemaMismatch(`${endpoint} (server)`, parsed.error.issues);
              if (options.strictSchema) {
                throw new ApiError(
                  retryRes.status,
                  `Schema validation failed: ${endpoint}`,
                  retryData,
                );
              }
              return retryData as T;
            }
            return parsed.data;
          }

          const data =
            retryData &&
            typeof retryData === "object" &&
            "response" in retryData
              ? retryData.response
              : retryData;

          return data as T;
        }

        // The retry is the request that failed: its status, code and request id, not the 401's.
        throw failure(retryRes, retryData, endpoint, options.method);
      }
    }

    throw failure(res, rawData, endpoint, options.method);
  }

  if (options.schema) {
    const parsed = options.schema.safeParse(rawData);
    if (!parsed.success) {
      logSchemaMismatch(`${endpoint} (server)`, parsed.error.issues);
      if (options.strictSchema) {
        throw new ApiError(
          res.status,
          `Schema validation failed: ${endpoint}`,
          rawData,
        );
      }
      // Lenient default: return the raw payload preserving the envelope shape.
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

// ─── Gateway factory ────────────────────────────────────────────────────────

/**
 * The five methods, sending the session or not. The options come first, so no value passed as
 * options (one typed wider than ServerOptions) can change the method or whether the session is sent.
 */
function createServerGateway(authenticated: boolean) {
  return {
    get: <T>(
      endpoint: string,
      schema?: z.ZodSchema<T>,
      options?: ServerOptions,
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
      options?: ServerOptions,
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
      options?: ServerOptions,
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
      options?: ServerOptions,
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
      schema?: z.ZodSchema<T>,
      options?: ServerOptions,
    ) =>
      request<T>(endpoint, {
        ...options,
        method: "DELETE",
        schema,
        authenticated,
      }),
  };
}

// ─── Exports ────────────────────────────────────────────────────────────────

/** Public gateway — no auth, for unauthenticated server-side calls */
export const publicServerClient = createServerGateway(false);

/** Private gateway — attaches Bearer token from cookies */
export const serverApiClient = createServerGateway(true);
