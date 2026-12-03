import { describe, expect, it } from "vitest";
import {
  PushCampaignListApiResponseSchema,
  PushConfigApiResponseSchema,
} from "./schemas";

const envelope = (response: unknown) => ({
  hasError: false,
  statusCode: 200,
  message: { general: [] },
  response,
});

const global = {
  kill_switch: false,
  daily_cap: 6,
  engagement_daily_cap: 1,
  max_per_minute: 6000,
  default_quiet_start: 22,
  default_quiet_end: 8,
  default_timezone: "Asia/Kolkata",
  nudge_window_start: 10,
  nudge_window_end: 20,
  fatigue_lookback_days: 14,
  max_backoff_days: 14,
  chunk_size: 1000,
};

describe("PushConfigApiResponseSchema", () => {
  it("keeps the fields that vary per rule", () => {
    const parsed = PushConfigApiResponseSchema.parse(
      envelope({
        configured: true,
        global,
        rules: {
          MEETING_SOON: {
            enabled: true,
            weight: 100,
            urgent: true,
            lead_minutes_min: 60,
            lead_minutes_max: 120,
            variants: [{ key: "see_you", title: "T", body: "B" }],
          },
        },
        types: { KARMA_AWARDED: true },
      }),
    );
    expect(parsed.response.rules.MEETING_SOON).toMatchObject({
      lead_minutes_min: 60,
      lead_minutes_max: 120,
    });
  });

  it("rejects a config without its global limits", () => {
    expect(
      PushConfigApiResponseSchema.safeParse(
        envelope({ configured: true, rules: {}, types: {} }),
      ).success,
    ).toBe(false);
  });
});

describe("PushCampaignListApiResponseSchema", () => {
  const campaign = {
    id: "c1",
    title: "Weekend challenge",
    body: "Join in",
    route: null,
    audience: { type: "all" },
    status: "scheduled",
    scheduled_at: "2026-12-04T10:00:00Z",
    respect_quiet_hours: true,
    target_count: 0,
    sent_count: 0,
    skipped_count: 0,
    failed_count: 0,
    created_at: "2026-12-03T10:00:00Z",
    sent_at: null,
    created_by: "Admin",
  };

  it("parses the campaign list and defaults missing audience ids", () => {
    const parsed = PushCampaignListApiResponseSchema.parse(
      envelope({ campaigns: [campaign] }),
    );
    expect(parsed.response.campaigns[0].audience).toEqual({
      type: "all",
      ids: [],
    });
  });

  it("rejects an unknown campaign status", () => {
    expect(
      PushCampaignListApiResponseSchema.safeParse(
        envelope({ campaigns: [{ ...campaign, status: "paused" }] }),
      ).success,
    ).toBe(false);
  });
});
