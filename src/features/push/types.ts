/** Mobile push admin types (backend `/api/v1/push/admin/`). */

import type { PushAudience, PushGlobalConfig, PushRuleConfig } from "./schemas";

// Response types are inferred from the Zod schemas the API layer parses with.
export type {
  PushAudience,
  PushAudienceOption,
  PushAudienceOptionsPage,
  PushAudienceType,
  PushCampaign,
  PushCampaignStatus,
  PushConfig,
  PushGlobalConfig,
  PushRuleConfig,
  PushStats,
  PushStatsRow,
  PushVariant,
  PushVariantStat,
} from "./schemas";

// ─── Request bodies ─────────────────────────────────────────────────────────

export type PushConfigPatch = {
  global?: Partial<PushGlobalConfig>;
  rules?: Record<string, Partial<PushRuleConfig>>;
  types?: Record<string, boolean>;
};

export type PushCampaignInput = {
  title: string;
  body: string;
  route?: string;
  audience: PushAudience;
  scheduled_at?: string;
  respect_quiet_hours: boolean;
};
