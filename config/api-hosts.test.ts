import { describe, expect, it } from "vitest";
import { apiImagePatterns, readApiHostSettings } from "./api-hosts";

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
