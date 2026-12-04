import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The real gateway runs; only fetch and the mismatch logger are stubbed.
const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  logSchemaMismatch: vi.fn(),
}));
vi.mock("@/api/errors", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/errors")>()),
  logSchemaMismatch: mocks.logSchemaMismatch,
}));

import {
  getAppVersionSettings,
  saveAppVersionSettings,
} from "./app-version.api";

const ENDPOINT_URL =
  "http://localhost:8000/api/v1/dashboard/feature/app-version/";

const settings = {
  android: {
    min_version: "1.2.0",
    latest_version: "1.3.0",
    store_url: "https://play.google.com/store/apps/details?id=org.mulearn.app",
  },
  ios: { min_version: "", latest_version: "1.3.0", store_url: "" },
};

const unset = { min_version: "", latest_version: "", store_url: "" };

function respondWith(response: unknown) {
  mocks.fetch.mockResolvedValueOnce(
    new Response(
      JSON.stringify({
        hasError: false,
        statusCode: 200,
        message: { general: [] },
        response,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ),
  );
}

describe("app version API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mocks.fetch);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("reads both platforms from the admin endpoint", async () => {
    respondWith(settings);
    await expect(getAppVersionSettings()).resolves.toEqual(settings);
    expect(mocks.fetch).toHaveBeenCalledWith(
      ENDPOINT_URL,
      expect.objectContaining({ method: "GET" }),
    );
    expect(mocks.logSchemaMismatch).not.toHaveBeenCalled();
  });

  it("treats missing and null fields and platforms as not set", async () => {
    respondWith({ android: { min_version: null, latest_version: "1.3.0" } });
    await expect(getAppVersionSettings()).resolves.toEqual({
      android: { ...unset, latest_version: "1.3.0" },
      ios: unset,
    });
    expect(mocks.logSchemaMismatch).not.toHaveBeenCalled();
  });

  it("logs a GET response that doesn't match the schema", async () => {
    respondWith({ android: { ...settings.android, min_version: 5 } });
    await getAppVersionSettings();
    expect(mocks.logSchemaMismatch).toHaveBeenCalledWith(
      "/api/v1/dashboard/feature/app-version/",
      expect.anything(),
    );
  });

  it("posts the full settings for both platforms", async () => {
    respondWith(settings);
    await expect(saveAppVersionSettings(settings)).resolves.toEqual(settings);
    const [url, init] = mocks.fetch.mock.calls[0];
    expect(url).toBe(ENDPOINT_URL);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual(settings);
    expect(mocks.logSchemaMismatch).not.toHaveBeenCalled();
  });

  it("keeps what was sent when the save returns no settings", async () => {
    respondWith(null);
    await expect(saveAppVersionSettings(settings)).resolves.toEqual(settings);
    expect(mocks.logSchemaMismatch).not.toHaveBeenCalled();
  });

  it("logs a POST response that doesn't match the schema", async () => {
    respondWith({ ios: { ...settings.ios, store_url: 42 } });
    await saveAppVersionSettings(settings);
    expect(mocks.logSchemaMismatch).toHaveBeenCalledWith(
      "/api/v1/dashboard/feature/app-version/",
      expect.anything(),
    );
  });
});
