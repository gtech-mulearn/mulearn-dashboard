import { describe, expect, it } from "vitest";
import { hasAnyRole, hasPermission } from "@/lib/auth/permissions";
import { ROLES } from "@/lib/auth/roles";
import {
  type DynamicNavContext,
  defaultOpenGroup,
  groupManagementItems,
  NAV_ITEMS,
  type NavGroup,
  shouldExpandAll,
} from "@/lib/nav-config";

// Mirrors useFilteredNav's visibility rules for the management section.
function groupsFor(
  roles: string[],
  context: DynamicNavContext = {},
): NavGroup[] {
  const visible = NAV_ITEMS.filter(
    (item) => item.section === "management",
  ).filter((item) => {
    if (item.permission) return hasPermission(roles, item.permission);
    if (item.dynamicCheck) return item.dynamicCheck(roles, context);
    if (item.roles?.length) return hasAnyRole(roles, item.roles);
    return true;
  });
  return groupManagementItems(visible);
}

const ids = (groups: NavGroup[], id: NavGroup["id"]) =>
  (groups.find((group) => group.id === id)?.items ?? [])
    .map((item) => item.id)
    .sort();

const groupIds = (groups: NavGroup[]) => groups.map((group) => group.id);

describe("management workspaces per role", () => {
  it("gives every management row a workspace", () => {
    for (const item of NAV_ITEMS) {
      if (item.section === "management") {
        expect(item.group, item.id).toBeDefined();
      }
    }
  });

  it("Admin: Management plus Campus & Regions", () => {
    const groups = groupsFor([ROLES.ADMIN]);
    expect(groupIds(groups)).toEqual(["platform", "regions"]);
    expect(ids(groups, "platform")).toEqual(
      [
        "admin-problem-statements",
        "interest-groups-manage",
        "manage-events",
        "management",
        "notifications-manage",
        "url-shortener",
        "weekly-twitches-manage",
      ].sort(),
    );
    expect(ids(groups, "regions")).toEqual(["district", "zonal"]);
    expect(shouldExpandAll(groups)).toBe(false);
  });

  it("Associate: only Management", () => {
    const groups = groupsFor([ROLES.ASSOCIATE]);
    expect(groupIds(groups)).toEqual(["platform"]);
    expect(ids(groups, "platform")).toEqual(
      ["management", "url-shortener", "weekly-twitches-manage"].sort(),
    );
    expect(shouldExpandAll(groups)).toBe(true);
  });

  it("Discord Moderator: just the hub", () => {
    const groups = groupsFor([ROLES.DISCORD_MODERATOR]);
    expect(ids(groups, "platform")).toEqual(["management"]);
  });

  it("Campus Lead: shared tools plus the Campus dashboard", () => {
    const groups = groupsFor([ROLES.CAMPUS_LEAD]);
    expect(ids(groups, "platform")).toEqual(
      ["collaboration-invites", "manage-events"].sort(),
    );
    expect(ids(groups, "regions")).toEqual(["campus-manage", "campus-score"]);
    expect(shouldExpandAll(groups)).toBe(false);
  });

  it("Campus Activation Team: the Campus Score review row, hidden for Admins", () => {
    const groups = groupsFor([ROLES.CAMPUS_ACTIVATION_TEAM]);
    expect(ids(groups, "platform")).toContain("campus-score-review");
    expect(
      ids(groupsFor([ROLES.ADMIN, ROLES.CAMPUS_ACTIVATION_TEAM]), "platform"),
    ).not.toContain("campus-score-review");
  });

  it("Zonal Campus Lead: Zonal dashboard, twitches and events", () => {
    const groups = groupsFor([ROLES.ZONAL_CAMPUS_LEAD]);
    expect(ids(groups, "platform")).toEqual(
      ["manage-events", "weekly-twitches-manage"].sort(),
    );
    expect(ids(groups, "regions")).toEqual(["zonal"]);
  });

  it("static IG Lead: Interest Groups sit in Management, not Regions", () => {
    const groups = groupsFor([ROLES.IG_LEAD]);
    expect(groupIds(groups)).toEqual(["platform"]);
    expect(ids(groups, "platform")).toEqual(
      ["interest-groups-manage", "weekly-twitches-manage"].sort(),
    );
  });

  it("per-IG lead: inbox, events and Interest Groups, no Regions", () => {
    const groups = groupsFor(["WEBDEV IGLead"]);
    expect(groupIds(groups)).toEqual(["platform"]);
    expect(ids(groups, "platform")).toEqual(
      [
        "collaboration-invites",
        "ig-tasks",
        "interest-groups-manage",
        "manage-events",
      ].sort(),
    );
  });

  it("Mentor only: two workspaces, so dropdowns", () => {
    const groups = groupsFor([ROLES.MENTOR]);
    expect(groupIds(groups)).toEqual(["platform", "mentoring"]);
    expect(ids(groups, "platform")).toEqual(["manage-events"]);
    expect(ids(groups, "mentoring")).toEqual(
      ["mentor-mentees", "mentor-sessions", "mentor-task-requests"].sort(),
    );
    expect(shouldExpandAll(groups)).toBe(false);
  });

  it("Company owner only: two workspaces, so dropdowns", () => {
    const groups = groupsFor([ROLES.COMPANY], { companyAccess: "owner" });
    expect(groupIds(groups)).toEqual(["platform", "company"]);
    expect(ids(groups, "platform")).toEqual(["manage-events"]);
    expect(ids(groups, "company")).toEqual(
      expect.arrayContaining([
        "company-jobs",
        "company-problem-statements",
        "company-ig-requests",
      ]),
    );
    expect(shouldExpandAll(groups)).toBe(false);
  });

  it("Admin who is also a Mentor: three workspaces, dropdowns", () => {
    const groups = groupsFor([ROLES.ADMIN, ROLES.MENTOR]);
    expect(groupIds(groups)).toEqual(["platform", "regions", "mentoring"]);
    expect(shouldExpandAll(groups)).toBe(false);
  });

  it("a single workspace is not a dropdown", () => {
    expect(shouldExpandAll(groupsFor([ROLES.ASSOCIATE]))).toBe(true);
    expect(shouldExpandAll(groupsFor(["WEBDEV IGLead"]))).toBe(true);
  });

  it("Mentor who owns a company: dropdowns", () => {
    const groups = groupsFor([ROLES.MENTOR, ROLES.COMPANY], {
      companyAccess: "owner",
    });
    expect(groupIds(groups)).toEqual(["platform", "mentoring", "company"]);
    expect(shouldExpandAll(groups)).toBe(false);
  });

  it("a plain student has no management workspace", () => {
    const groups = groupsFor([ROLES.STUDENT]);
    expect(groups).toEqual([]);
    expect(shouldExpandAll(groups)).toBe(true);
  });
});

describe("row order inside Management", () => {
  it("puts the hub first and the lead inbox and Interest Groups last", () => {
    const rows = groupsFor([ROLES.ADMIN])[0].items.map((item) => item.id);
    expect(rows).toEqual([
      "management",
      "admin-problem-statements",
      "notifications-manage",
      "url-shortener",
      "weekly-twitches-manage",
      "manage-events",
      "interest-groups-manage",
    ]);
  });

  it("keeps the same order for a lead", () => {
    const rows = groupsFor(["WEBDEV IGLead"])[0].items.map((item) => item.id);
    expect(rows).toEqual([
      "manage-events",
      "collaboration-invites",
      "interest-groups-manage",
      "ig-tasks",
    ]);
  });
});

describe("workspace that starts open", () => {
  it("staff start in Management", () => {
    expect(defaultOpenGroup(groupsFor([ROLES.ADMIN]))).toBe("platform");
    expect(defaultOpenGroup(groupsFor([ROLES.ASSOCIATE]))).toBe("platform");
    expect(defaultOpenGroup(groupsFor([ROLES.ADMIN, ROLES.MENTOR]))).toBe(
      "platform",
    );
  });

  it("a mentor starts in Mentoring", () => {
    expect(defaultOpenGroup(groupsFor([ROLES.MENTOR]))).toBe("mentoring");
  });

  it("a company owner starts in Company", () => {
    const groups = groupsFor([ROLES.COMPANY], { companyAccess: "owner" });
    expect(defaultOpenGroup(groups)).toBe("company");
  });

  it("a Campus Lead starts in Campus & Regions", () => {
    expect(defaultOpenGroup(groupsFor([ROLES.CAMPUS_LEAD]))).toBe("regions");
  });

  it("a lone workspace is the one that opens", () => {
    expect(defaultOpenGroup(groupsFor(["WEBDEV IGLead"]))).toBe("platform");
  });

  it("nobody with no workspace has one", () => {
    expect(defaultOpenGroup(groupsFor([ROLES.STUDENT]))).toBeUndefined();
  });
});
