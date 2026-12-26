import { describe, expect, it } from "vitest";
import { ADMIN_ROLES, ROLES } from "./roles";
import { findRouteConfig } from "./route-access";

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

describe("/dashboard/management/notifications", () => {
  it("delegates access checks to server-side requireCapability", () => {
    expect(
      findRouteConfig("/dashboard/management/notifications")?.roles,
    ).toEqual([]);
  });
});
