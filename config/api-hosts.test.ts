import { describe, expect, it } from "vitest";
import {
  apiImagePatterns,
  contentSecurityPolicy,
  localApiOrigin,
  readApiHostSettings,
} from "./api-hosts";

// The policy the dashboard sent before the local-API flag existed. With the
// flag off it must not change by a byte.
const PRODUCTION_CSP =
  "default-src 'self' blob: data:; " +
  "connect-src 'self' blob: data: https:; " +
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https:; " +
  "style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' blob: data: https: *; " +
  "media-src 'self' blob: data: https: *; " +
  "font-src 'self' data: https:; " +
  "object-src 'none'; " +
  "frame-src 'self' blob: data: https:; " +
  "frame-ancestors 'none'; " +
  "worker-src 'self' blob: data:; " +
  "child-src 'self' blob: data:; " +
  "upgrade-insecure-requests;";

describe("readApiHostSettings", () => {
  it("turns the flag on only for the exact text true", () => {
    expect(
      readApiHostSettings({ NEXT_PUBLIC_ALLOW_LOCAL_API: "true" })
        .allowLocalApi,
    ).toBe(true);
    for (const value of [undefined, "", "1", "TRUE", "yes", "false"]) {
      expect(
        readApiHostSettings({ NEXT_PUBLIC_ALLOW_LOCAL_API: value })
          .allowLocalApi,
      ).toBe(false);
    }
  });

  it("reads the API and media URLs", () => {
    expect(
      readApiHostSettings({
        NEXT_PUBLIC_DJANGO_API_URL: "https://api.example.org",
        NEXT_PUBLIC_MEDIA_URL: "https://media.example.org",
      }),
    ).toEqual({
      apiUrl: "https://api.example.org",
      mediaUrl: "https://media.example.org",
      allowLocalApi: false,
    });
  });
});

describe("contentSecurityPolicy", () => {
  it("is the production policy with the flag off, whatever the API URL", () => {
    for (const apiUrl of [
      undefined,
      "https://api.example.org",
      "http://127.0.0.1:8200",
    ]) {
      expect(contentSecurityPolicy({ apiUrl, allowLocalApi: false })).toBe(
        PRODUCTION_CSP,
      );
    }
  });

  it("is the production policy with the flag on and an https API", () => {
    expect(
      contentSecurityPolicy({
        apiUrl: "https://api.example.org",
        allowLocalApi: true,
      }),
    ).toBe(PRODUCTION_CSP);
  });

  it("allows a local http API and stops upgrading requests", () => {
    const csp = contentSecurityPolicy({
      apiUrl: "http://127.0.0.1:8200/",
      allowLocalApi: true,
    });
    expect(csp).toContain(
      "connect-src 'self' blob: data: https: http://127.0.0.1:8200;",
    );
    expect(csp).toContain(
      "img-src 'self' blob: data: https: * http://127.0.0.1:8200;",
    );
    expect(csp).not.toContain("upgrade-insecure-requests");
    // Nothing else moves.
    expect(
      csp
        .replace(" http://127.0.0.1:8200;", ";")
        .replace(" http://127.0.0.1:8200;", ";"),
    ).toBe(PRODUCTION_CSP.replace(" upgrade-insecure-requests;", ""));
  });
});

describe("localApiOrigin", () => {
  it("is the origin of an http API with the flag on", () => {
    expect(
      localApiOrigin({
        apiUrl: "http://localhost:8200/api",
        allowLocalApi: true,
      }),
    ).toBe("http://localhost:8200");
  });

  it("is null for https, a bad URL, no URL or the flag off", () => {
    expect(
      localApiOrigin({ apiUrl: "https://a.example", allowLocalApi: true }),
    ).toBeNull();
    expect(
      localApiOrigin({ apiUrl: "not a url", allowLocalApi: true }),
    ).toBeNull();
    expect(localApiOrigin({ allowLocalApi: true })).toBeNull();
    expect(
      localApiOrigin({ apiUrl: "http://127.0.0.1:8200", allowLocalApi: false }),
    ).toBeNull();
  });
});

describe("apiImagePatterns", () => {
  it("allows the API's pictures on an https API", () => {
    expect(
      apiImagePatterns({
        apiUrl: "https://api.example.org",
        allowLocalApi: false,
      }),
    ).toEqual([
      {
        protocol: "https",
        hostname: "api.example.org",
        port: "",
        pathname: "/muback-media/**",
      },
    ]);
  });

  it("adds the media worker's assets under its base path", () => {
    expect(
      apiImagePatterns({
        mediaUrl: "https://media.example.org/cdn/",
        allowLocalApi: false,
      }),
    ).toEqual([
      {
        protocol: "https",
        hostname: "media.example.org",
        port: "",
        pathname: "/cdn/v1/media/**",
      },
    ]);
  });

  it("allows an http API only with the flag on", () => {
    expect(
      apiImagePatterns({
        apiUrl: "http://127.0.0.1:8200",
        allowLocalApi: false,
      }),
    ).toEqual([]);
    expect(
      apiImagePatterns({
        apiUrl: "http://127.0.0.1:8200",
        allowLocalApi: true,
      }),
    ).toEqual([
      {
        protocol: "http",
        hostname: "127.0.0.1",
        port: "8200",
        pathname: "/muback-media/**",
      },
    ]);
  });

  it("ignores missing, malformed and non-http URLs", () => {
    expect(
      apiImagePatterns({
        apiUrl: "ftp://files.example.org",
        mediaUrl: "nonsense",
        allowLocalApi: true,
      }),
    ).toEqual([]);
    expect(apiImagePatterns({ allowLocalApi: false })).toEqual([]);
  });
});
