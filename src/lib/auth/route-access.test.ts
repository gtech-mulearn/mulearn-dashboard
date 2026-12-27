import { describe, expect, it } from "vitest";
import { PERMISSIONS } from "./permissions";
import { ADMIN_ROLES, ROLES } from "./roles";
import { findRouteConfig, routeAccessMap } from "./route-access";

// The unified Role Verification page is Admin-only (spec D3). Every route
// that leads into it must be too, or Fellows land on a page whose APIs all
// refuse them.
describe.each([
  "/dashboard/management/verification",
  "/dashboard/management/role-verification",
  "/dashboard/management/mentor-verification",
  "/dashboard/management/organizations/verify",
  "/dashboard/management/manage-companies",
])("%s", (path) => {
  it("is Admin-only", () => {
    expect(findRouteConfig(path)?.roles).toEqual(ADMIN_ROLES);
  });
});

// Access control: the API grants access.view and access.edit to Admins only
// (mulearn-rs docs/architecture/roles-editor-api.md), so every page under it
// is Admin-only, deep links included.
describe.each([
  "/dashboard/management/access",
  "/dashboard/management/access/roles",
  "/dashboard/management/access/roles/3f1c",
  "/dashboard/management/access/people",
  "/dashboard/management/access/permissions",
  "/dashboard/management/access/check",
  "/dashboard/management/access/audit",
])("%s", (path) => {
  it("is Admin-only", () => {
    expect(findRouteConfig(path)?.roles).toEqual(ADMIN_ROLES);
  });
});

// The backend lets only the zone's or district's own lead in, no Admin
// (zonal.dashboard and district.dashboard in mulearn-rs
// crates/platform/src/permission_rules.rs).
describe.each([
  ["/dashboard/zonal", [ROLES.ZONAL_CAMPUS_LEAD]],
  ["/dashboard/district", [ROLES.DISTRICT_CAMPUS_LEAD]],
])("%s", (path, roles) => {
  it("is for its lead only, not for Admins", () => {
    expect(findRouteConfig(path)?.roles).toEqual(roles);
    expect(findRouteConfig(path)?.roles).not.toContain(ROLES.ADMIN);
  });
});

// Hackathons are retired; they run as events (mulearn-rs ADR 0035).
describe("retired hackathon access", () => {
  it("has no route entry and no permission", () => {
    expect(routeAccessMap).not.toHaveProperty(["/dashboard/hackathon"]);
    expect(PERMISSIONS).not.toHaveProperty(["hackathons:manage"]);
  });
});

describe("/dashboard/management/notifications", () => {
  it("delegates access checks to server-side requireCapability", () => {
    expect(
      findRouteConfig("/dashboard/management/notifications")?.roles,
    ).toEqual([]);
  });
});
