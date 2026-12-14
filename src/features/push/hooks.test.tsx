import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ sendTestPush: vi.fn() }));

vi.mock("./api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./api")>()),
  sendTestPush: mocks.sendTestPush,
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { notificationKeys } from "@/features/notification";
import { campaignRefetchInterval, useSendTestPush } from "./hooks";
import type { PushCampaign } from "./types";

function setup() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { invalidate, ...renderHook(() => useSendTestPush(), { wrapper }) };
}

describe("useSendTestPush", () => {
  it("refreshes the activity log after a success", async () => {
    mocks.sendTestPush.mockResolvedValueOnce(undefined);
    const { result, invalidate } = setup();
    result.current.mutate({ title: "T", body: "B" });
    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: notificationKeys.activityLogAll(),
      }),
    );
  });

  it("refreshes the activity log after a failure too", async () => {
    mocks.sendTestPush.mockRejectedValueOnce(new Error("no devices"));
    const { result, invalidate } = setup();
    result.current.mutate({ title: "T", body: "B" });
    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: notificationKeys.activityLogAll(),
      }),
    );
  });
});

describe("campaignRefetchInterval", () => {
  const now = Date.parse("2026-12-03T10:00:00Z");
  const campaign = (
    status: PushCampaign["status"],
    scheduled_at: string | null = null,
  ) => ({ status, scheduled_at }) as PushCampaign;

  it("does not poll without campaigns that can change", () => {
    expect(campaignRefetchInterval(undefined, now)).toBe(false);
    expect(campaignRefetchInterval([campaign("sent")], now)).toBe(false);
  });

  it("polls every 5 s while a campaign is sending", () => {
    expect(
      campaignRefetchInterval(
        [campaign("scheduled", "2026-12-03T12:00:00Z"), campaign("sending")],
        now,
      ),
    ).toBe(5_000);
  });

  it("wakes when the earliest scheduled campaign is due", () => {
    expect(
      campaignRefetchInterval(
        [
          campaign("scheduled", "2026-12-03T10:10:00Z"),
          campaign("scheduled", "2026-12-03T10:02:00Z"),
        ],
        now,
      ),
    ).toBe(2 * 60_000 + 1_000);
  });

  it("checks every 30 s once a scheduled campaign is past due", () => {
    expect(
      campaignRefetchInterval(
        [campaign("scheduled", "2026-12-03T09:59:00Z")],
        now,
      ),
    ).toBe(30_000);
  });

  it("waits at most an hour for a campaign far ahead", () => {
    expect(
      campaignRefetchInterval(
        [campaign("scheduled", "2026-12-05T10:00:00Z")],
        now,
      ),
    ).toBe(60 * 60 * 1000);
  });
});
