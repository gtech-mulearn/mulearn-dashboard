/**
 * Tabs of the unified Role Verification page.
 *
 * 📍 src/lib/verification-tabs.ts
 *
 * The active tab lives only in the URL (?tab=), so hub cards and the
 * redirects from the retired pages can deep-link to a queue. Shared, not in
 * the role-verification feature, because the Management hub sections
 * (src/lib/management-sections.ts) link to the tabs, and a shared layer may
 * not import a feature (docs/architecture/04-module-rules.md, rule 4). The
 * feature re-exports all of it.
 */

export const VERIFICATION_TABS = [
  "mentor",
  "enabler",
  "college",
  "company",
] as const;

export type VerificationTab = (typeof VERIFICATION_TABS)[number];

export const VERIFICATION_TAB_LABELS: Record<VerificationTab, string> = {
  mentor: "Mentor",
  enabler: "Enabler",
  college: "College",
  company: "Company",
};

const DEFAULT_TAB: VerificationTab = "mentor";
const ROLE_VERIFICATION_PATH = "/dashboard/management/role-verification";

export function parseVerificationTab(
  value: string | null | undefined,
): VerificationTab {
  const normalized = (value ?? "").toLowerCase();
  return (VERIFICATION_TABS as readonly string[]).includes(normalized)
    ? (normalized as VerificationTab)
    : DEFAULT_TAB;
}

export function verificationTabHref(tab: VerificationTab): string {
  return `${ROLE_VERIFICATION_PATH}?tab=${tab}`;
}
