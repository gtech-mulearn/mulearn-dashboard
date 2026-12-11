import { describe, expect, it } from "vitest";
import { hasAnyRole } from "@/lib/auth/permissions";
import { ROLES } from "@/lib/auth/roles";
import { findRouteConfig } from "@/lib/auth/route-access";
import { MANAGEMENT_ITEMS } from "@/lib/management-items";
import { SECTIONS_BY_MODULE } from "@/lib/management-sections";
import { isCompanyFeatureItem, NAV_ITEMS } from "@/lib/nav-config";

// A sidebar row, hub tile or section card the user can see must lead to a
// page the route guard lets them open. Otherwise it is a dead link.

const roleSets: string[][] = [
  ...Object.values(ROLES).map((role) => [role]),
  ["WEBDEV IGLead"],
  ["WEBDEV CampusIGLead"],
];

function routeAllows(href: string, roles: readonly string[]): boolean {
  const path = href.split("?")[0];
  const config = findRouteConfig(path);
  if (!config || config.roles.length === 0) return true;
  return (
    config.roles.some((role) => roles.includes(role)) ||
    (config.dynamicCheck?.(roles) ?? false)
  );
}

describe("management links match the route guard", () => {
  it.each(roleSets)("hub modules for %s", (...roles) => {
    for (const item of MANAGEMENT_ITEMS) {
      // Capability-granted access is checked server-side, not by role.
      if (item.capability && !hasAnyRole(roles, item.roles)) continue;
      if (hasAnyRole(roles, item.roles)) {
        expect(routeAllows(item.path, roles), item.path).toBe(true);
      }
    }
  });

  it.each(roleSets)("section cards for %s", (...roles) => {
    for (const sections of Object.values(SECTIONS_BY_MODULE)) {
      for (const section of sections) {
        if (hasAnyRole(roles, section.roles)) {
          expect(routeAllows(section.href, roles), section.href).toBe(true);
        }
      }
    }
  });

  it.each(roleSets)("management sidebar rows for %s", (...roles) => {
    for (const item of NAV_ITEMS) {
      if (item.section !== "management") continue;
      // Company access comes from company relationships, tested elsewhere.
      if (isCompanyFeatureItem(item) && item.dynamicCheck) continue;
      // Permission items are covered by the permissions tests.
      if (item.permission) continue;

      const byRole = item.roles ? hasAnyRole(roles, item.roles) : true;
      const visible = item.dynamicCheck ? item.dynamicCheck(roles, {}) : byRole;
      if (visible) {
        expect(routeAllows(item.href, roles), item.id).toBe(true);
      }
    }
  });
});
