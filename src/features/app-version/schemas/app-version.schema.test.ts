import { describe, expect, it } from "vitest";
import {
  appPlatformVersionSchema,
  appVersionSettingsSchema,
  compareAppVersions,
} from "./app-version.schema";

const platform = (overrides: Record<string, string> = {}) => ({
  min_version: "1.2.0",
  latest_version: "1.3.0",
  store_url: "https://play.google.com/store/apps/details?id=org.mulearn.app",
  ...overrides,
});

function issuesFor(overrides: Record<string, string>) {
  const result = appPlatformVersionSchema.safeParse(platform(overrides));
  return result.success
    ? []
    : result.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
      }));
}

describe("compareAppVersions", () => {
  it("compares each part as a number", () => {
    expect(compareAppVersions("1.10.0", "1.9.0")).toBeGreaterThan(0);
    expect(compareAppVersions("1.2.3", "1.2.3")).toBe(0);
    expect(compareAppVersions("0.9.9", "1.0.0")).toBeLessThan(0);
  });
});

describe("appPlatformVersionSchema", () => {
  it("accepts MAJOR.MINOR.PATCH versions and an https store link", () => {
    expect(issuesFor({})).toEqual([]);
  });

  it("accepts all fields empty (not set)", () => {
    expect(
      issuesFor({ min_version: "", latest_version: "", store_url: "" }),
    ).toEqual([]);
  });

  it("trims spaces before checking", () => {
    const parsed = appPlatformVersionSchema.parse(
      platform({ latest_version: " 1.3.0 " }),
    );
    expect(parsed.latest_version).toBe("1.3.0");
  });

  it.each([
    "1.3",
    "1.3.0.1",
    "v1.3.0",
    "1.3.0-beta",
    "1..0",
  ])("rejects the version %s", (version) => {
    expect(issuesFor({ latest_version: version })).toEqual([
      {
        path: "latest_version",
        message: "Use MAJOR.MINOR.PATCH, like 1.4.0.",
      },
    ]);
  });

  it("rejects a minimum above the latest version", () => {
    expect(
      issuesFor({ min_version: "1.10.0", latest_version: "1.9.0" }),
    ).toEqual([
      {
        path: "min_version",
        message: "Minimum can't be above the latest version.",
      },
    ]);
  });

  it("allows a minimum equal to the latest version", () => {
    expect(
      issuesFor({ min_version: "1.3.0", latest_version: "1.3.0" }),
    ).toEqual([]);
  });

  it("allows a minimum with no latest version set", () => {
    expect(issuesFor({ min_version: "2.0.0", latest_version: "" })).toEqual([]);
  });

  it.each([
    "play.google.com/store",
    "ftp://example.com/app",
    "not a link",
  ])("rejects the store link %s", (url) => {
    expect(issuesFor({ store_url: url })).toEqual([
      {
        path: "store_url",
        message: "Use a full link starting with https://.",
      },
    ]);
  });

  it("accepts an http store link", () => {
    expect(issuesFor({ store_url: "http://example.com/app" })).toEqual([]);
  });

  it("rejects a store link longer than 100 characters", () => {
    const url = `https://example.com/${"a".repeat(81)}`;
    expect(url).toHaveLength(101);
    expect(issuesFor({ store_url: url })).toEqual([
      {
        path: "store_url",
        message: "Keep the link to 100 characters or fewer.",
      },
    ]);
    expect(issuesFor({ store_url: url.slice(0, 100) })).toEqual([]);
  });
});

describe("appVersionSettingsSchema", () => {
  it("checks each platform on its own", () => {
    const result = appVersionSettingsSchema.safeParse({
      android: platform(),
      ios: platform({ min_version: "2.0.0", latest_version: "1.0.0" }),
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.path.join("."))).toEqual([
      "ios.min_version",
    ]);
  });
});
