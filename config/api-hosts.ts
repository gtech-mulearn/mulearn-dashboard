/**
 * What next.config.ts allows from the API: the image hosts for next/image.
 *
 * Pure functions of the environment, so the production output can be
 * pinned by tests.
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
