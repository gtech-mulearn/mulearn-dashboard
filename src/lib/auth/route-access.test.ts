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

describe("/dashboard/management/notifications", () => {
  it("delegates access checks to server-side requireCapability", () => {
    expect(
      findRouteConfig("/dashboard/management/notifications")?.roles,
    ).toEqual([]);
  });
});

describe("Campus Score routes", () => {
  it.each([
    ["/dashboard/campus/score", [ROLES.CAMPUS_LEAD]],
    ["/dashboard/campus/score/some-id/edit", [ROLES.CAMPUS_LEAD]],
    ["/dashboard/campus/some-org-id", []],
    [
      "/dashboard/management/campus-score/cvp-tasks",
      [ROLES.ADMIN, ROLES.CAMPUS_ACTIVATION_TEAM],
    ],
    ["/dashboard/management/campus-score/logs", [ROLES.ADMIN]],
  ])("%s", (path, roles) => {
    expect(findRouteConfig(path)?.roles).toEqual(roles);
  });
});
