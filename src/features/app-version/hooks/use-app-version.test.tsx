import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  saveAppVersionSettings: vi.fn(),
  toast: { error: vi.fn(), success: vi.fn() },
}));

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  saveAppVersionSettings: mocks.saveAppVersionSettings,
}));
vi.mock("sonner", () => ({ toast: mocks.toast }));

import { ApiError } from "@/api/errors";
import { appVersionKeys } from "./query-keys";
import { useSaveAppVersionSettings } from "./use-app-version";

const settings = {
  android: { min_version: "1.0.0", latest_version: "1.3.0", store_url: "" },
  ios: { min_version: "", latest_version: "", store_url: "" },
};

function setup() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return {
    client,
    ...renderHook(() => useSaveAppVersionSettings(), { wrapper }),
  };
}

describe("useSaveAppVersionSettings", () => {
  beforeEach(() => vi.clearAllMocks());

  it("caches what was saved and confirms it", async () => {
    mocks.saveAppVersionSettings.mockResolvedValueOnce(settings);
    const { result, client } = setup();
    result.current.mutate(settings);
    await waitFor(() =>
      expect(mocks.toast.success).toHaveBeenCalledWith(
        "Mobile app versions saved.",
      ),
    );
    expect(client.getQueryData(appVersionKeys.settings())).toEqual(settings);
  });

  it("shows the backend's message when saving fails", async () => {
    mocks.saveAppVersionSettings.mockRejectedValueOnce(
      new ApiError(400, "Bad request", {
        hasError: true,
        message: { general: ["Minimum version can't be above latest."] },
      }),
    );
    const { result } = setup();
    result.current.mutate(settings);
    await waitFor(() =>
      expect(mocks.toast.error).toHaveBeenCalledWith(
        "Minimum version can't be above latest.",
      ),
    );
    expect(mocks.toast.success).not.toHaveBeenCalled();
  });
});
