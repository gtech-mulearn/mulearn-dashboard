import { beforeEach, describe, expect, it, vi } from "vitest";

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/api/client", () => ({ apiClient: { get, post } }));

import {
  getAppVersionSettings,
  saveAppVersionSettings,
} from "./app-version.api";

const ENDPOINT = "/api/v1/dashboard/feature/app-version/";

const settings = {
  android: {
    min_version: "1.2.0",
    latest_version: "1.3.0",
    store_url: "https://play.google.com/store/apps/details?id=org.mulearn.app",
  },
  ios: { min_version: "", latest_version: "1.3.0", store_url: "" },
};

describe("app version API", () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it("reads both platforms from the admin endpoint", async () => {
    get.mockResolvedValue(settings);
    await expect(getAppVersionSettings()).resolves.toEqual(settings);
    expect(get).toHaveBeenCalledWith(ENDPOINT);
  });

  it("treats missing and null fields as not set", async () => {
    get.mockResolvedValue({ android: { min_version: null } });
    await expect(getAppVersionSettings()).resolves.toEqual({
      android: { min_version: "", latest_version: "", store_url: "" },
      ios: { min_version: "", latest_version: "", store_url: "" },
    });
  });

  it("posts the full settings for both platforms", async () => {
    post.mockResolvedValue(settings);
    await expect(saveAppVersionSettings(settings)).resolves.toEqual(settings);
    expect(post).toHaveBeenCalledWith(ENDPOINT, settings);
  });

  it("falls back to what was sent when the response has no settings", async () => {
    post.mockResolvedValue(null);
    await expect(saveAppVersionSettings(settings)).resolves.toEqual(settings);
  });
});
