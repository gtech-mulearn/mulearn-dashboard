/**
 * Step Resolution
 *
 * 📍 src/features/tour/lib/build-steps.ts
 */

import { ROLES } from "@/lib/auth/roles";
import { isCompanyFeatureItem, type NavItem } from "@/lib/nav-config";
import type { TourStep, TourStepContext } from "../types";

/**
 * Nav items that render locked for an unverified Company account — same rule
 * as `isCompanyFeatureItem` in `src/lib/nav-config.ts`, which the sidebar uses.
 * The tour must skip these instead of spotlighting a disabled link.
 */
const isCompanyRestrictedNavId = (navId: string) =>
  isCompanyFeatureItem({ id: navId } as NavItem);

export function buildSteps(
  allSteps: readonly TourStep[],
  ctx: TourStepContext,
): TourStep[] {
  const isCompany = ctx.roles.includes(ROLES.COMPANY);
  const isRestrictedCompany = isCompany && !ctx.isCompanyVerified;

  return allSteps.filter((step) => {
    if (
      isRestrictedCompany &&
      step.navId &&
      isCompanyRestrictedNavId(step.navId)
    ) {
      return false;
    }
    if (
      step.requiresRole &&
      !step.requiresRole.some((r) => ctx.roles.includes(r))
    ) {
      return false;
    }
    if (step.requiresFlag && !step.requiresFlag(ctx)) return false;
    return true;
  });
}
