/**
 * What next.config.ts allows from the API: the image hosts for next/image
 * and the Content-Security-Policy.
 *
 * Pure functions of the environment, so the production output can be
 * pinned by tests. With NEXT_PUBLIC_ALLOW_LOCAL_API unset, the policy is the
 * one the dashboard always sent.
 */
import type { NextConfig } from "next";

type RemotePattern = Exclude<
  NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]>[number],
  URL
>;

export interface ApiHostSettings {
  /** NEXT_PUBLIC_DJANGO_API_URL: the API origin. */
  apiUrl?: string;
  /**
   * NEXT_PUBLIC_MEDIA_URL: the media worker's public base URL
   * (MEDIA_PUBLIC_BASE_URL in the backend, ADR 0015). Optional.
   */
  mediaUrl?: string;
  /**
   * NEXT_PUBLIC_ALLOW_LOCAL_API === "true": allow an http API, such as a
   * Rust or Django backend on 127.0.0.1. For local development only.
   */
  allowLocalApi: boolean;
}

export function readApiHostSettings(
  env: Record<string, string | undefined>,
): ApiHostSettings {
  return {
    apiUrl: env.NEXT_PUBLIC_DJANGO_API_URL,
    mediaUrl: env.NEXT_PUBLIC_MEDIA_URL,
    allowLocalApi: env.NEXT_PUBLIC_ALLOW_LOCAL_API === "true",
  };
}

/** The URL when it is http(s) and allowed: https always, http only locally. */
function allowedUrl(
  raw: string | undefined,
  allowLocalApi: boolean,
): URL | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol === "https:") return url;
  if (url.protocol === "http:" && allowLocalApi) return url;
  return null;
}

function patternFor(url: URL, pathname: string): RemotePattern {
  return {
    protocol: url.protocol === "http:" ? "http" : "https",
    hostname: url.hostname,
    port: url.port,
    pathname,
  };
}

/**
 * Image patterns for the API's pictures and the media worker's assets.
 *
 * Pictures are `{BE_DOMAIN_NAME}/muback-media/...` (mulearn-rs
 * docs/architecture/wire-contract.md), on the API's origin; media assets are
 * `<MEDIA_PUBLIC_BASE_URL>/v1/media/<id>` (mulearn-rs ADR 0015).
 */
export function apiImagePatterns(settings: ApiHostSettings): RemotePattern[] {
  const patterns: RemotePattern[] = [];
  const api = allowedUrl(settings.apiUrl, settings.allowLocalApi);
  if (api) patterns.push(patternFor(api, "/muback-media/**"));
  const media = allowedUrl(settings.mediaUrl, settings.allowLocalApi);
  if (media) {
    const base = media.pathname.replace(/\/+$/, "");
    patterns.push(patternFor(media, `${base}/v1/media/**`));
  }
  return patterns;
}

/**
 * The http origin of the API, when the local flag is on and the API is
 * plain http; otherwise null.
 */
export function localApiOrigin(settings: ApiHostSettings): string | null {
  if (!settings.allowLocalApi || !settings.apiUrl) return null;
  try {
    const url = new URL(settings.apiUrl);
    return url.protocol === "http:" ? url.origin : null;
  } catch {
    return null;
  }
}

const CSP_DIRECTIVES: ReadonlyArray<readonly [string, readonly string[]]> = [
  ["default-src", ["'self'", "blob:", "data:"]],
  ["connect-src", ["'self'", "blob:", "data:", "https:"]],
  [
    "script-src",
    ["'self'", "'unsafe-inline'", "'unsafe-eval'", "blob:", "https:"],
  ],
  ["style-src", ["'self'", "'unsafe-inline'"]],
  ["img-src", ["'self'", "blob:", "data:", "https:", "*"]],
  ["media-src", ["'self'", "blob:", "data:", "https:", "*"]],
  ["font-src", ["'self'", "data:", "https:"]],
  ["object-src", ["'none'"]],
  ["frame-src", ["'self'", "blob:", "data:", "https:"]],
  ["frame-ancestors", ["'none'"]],
  ["worker-src", ["'self'", "blob:", "data:"]],
  ["child-src", ["'self'", "blob:", "data:"]],
  ["upgrade-insecure-requests", []],
];

/**
 * The Content-Security-Policy header value. A local http API is added to
 * connect-src and img-src, and upgrade-insecure-requests is dropped, since
 * it would turn every call to it into https.
 */
export function contentSecurityPolicy(settings: ApiHostSettings): string {
  const local = localApiOrigin(settings);
  return CSP_DIRECTIVES.filter(
    ([name]) => !(local && name === "upgrade-insecure-requests"),
  )
    .map(([name, sources]) => {
      const extra =
        local && (name === "connect-src" || name === "img-src") ? [local] : [];
      return `${[name, ...sources, ...extra].join(" ")};`;
    })
    .join(" ");
}
