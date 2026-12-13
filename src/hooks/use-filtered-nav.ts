/**
 * useFilteredNav Hook
 *
 * 📍 src/hooks/use-filtered-nav.ts
 *
 * Filters navigation items based on the current user's permissions and roles.
 * Returns items grouped by section, already filtered for visibility.
 *
 * This hook bridges nav-config.ts with the RBAC system:
 *   - Items with `permission` → checked via `usePermissions().can()`
 *   - Items with `roles` → checked via `usePermissions().hasRole()`
 *   - Items with neither → visible to all authenticated users
 */

"use client";

import { useMemo } from "react";
// Direct import on purpose: this runs in the sidebar on every page, and the
// company-jobs barrel isn't tree-shaken here — it would add ~800 KB of JS.
import { useCompanyAccess } from "@/features/company-jobs/hooks/use-company-access";
import { useMentorApplicationStatus } from "@/features/mentor/onboarding/hooks/use-onboarding";
import { usePermissions } from "@/hooks/use-permissions";
import { ROLES } from "@/lib/auth/roles";
import {
  type DynamicNavContext,
  defaultOpenGroup,
  groupManagementItems,
  NAV_ITEMS,
  type NavGroup,
  type NavGroupId,
  type NavItem,
  shouldExpandAll,
} from "@/lib/nav-config";

interface UseFilteredNavReturn {
  /** Main navigation items visible to the current user */
  mainItems: NavItem[];
  /**
   * Every management/admin item visible to the current user (complete, so the
   * tour can see them all). The sidebar renders `managementGroups` instead.
   */
  managementItems: NavItem[];
  /** Workspaces to render, in order. */
  managementGroups: NavGroup[];
  /** Workspace that starts open when there are several. */
  defaultOpenGroup: NavGroupId | undefined;
  /** True when the user has a single workspace: expanded, no dropdown. */
  expandAll: boolean;
  /** A mentor whose application status has loaded and is not approved. */
  isMentorPending: boolean;
  /** Bottom section items visible to the current user */
  bottomItems: NavItem[];
  /** Whether permissions are still loading */
  isLoading: boolean;
}

export function useFilteredNav(): UseFilteredNavReturn {
  const {
    can,
    hasRole,
    roles,
    dynamicTypes,
    isLoading: permissionsLoading,
  } = usePermissions();

  const isMentor = hasRole([ROLES.MENTOR]);
  const { data: mentorStatus, isLoading: mentorStatusLoading } =
    useMentorApplicationStatus(isMentor);

  const isMentorVerified = isMentor
    ? mentorStatus?.status === "APPROVED"
    : false;

  // Not "pending" while the status is still loading, so approved mentors
  // never see their rows flash locked.
  const isMentorPending =
    isMentor && !mentorStatusLoading && mentorStatus?.status !== "APPROVED";

  // Owners, co-admins and company mentors all get company entries, but only
  // the owner holds the Company role.
  const { role: companyAccess, isLoading: companyAccessLoading } =
    useCompanyAccess();

  const dynamicContext: DynamicNavContext = useMemo(
    () => ({ isMentorVerified, companyAccess, dynamicTypes }),
    [isMentorVerified, companyAccess, dynamicTypes],
  );

  const filtered = useMemo(() => {
    const visible = NAV_ITEMS.filter((item) => {
      // No restriction → visible to all authenticated users
      if (
        !item.permission &&
        (!item.roles || item.roles.length === 0) &&
        !item.dynamicCheck
      ) {
        return true;
      }

      // Permission-based check
      if (item.permission) {
        return can(item.permission);
      }

      // Role-based check (static + dynamic)
      if (item.roles && item.roles.length > 0) {
        if (hasRole(item.roles)) {
          if (item.dynamicCheck)
            return item.dynamicCheck(roles, dynamicContext);
          return true;
        }
        if (item.dynamicCheck) return item.dynamicCheck(roles, dynamicContext);
        return false;
      }

      // Dynamic-only check (no static roles)
      if (item.dynamicCheck) return item.dynamicCheck(roles, dynamicContext);

      return false;
    });

    const managementItems = visible.filter(
      (item) => item.section === "management",
    );

    const groups = groupManagementItems(managementItems);

    return {
      mainItems: visible.filter((item) => item.section === "main"),
      managementItems,
      managementGroups: groups,
      defaultOpenGroup: defaultOpenGroup(groups),
      expandAll: shouldExpandAll(groups),
      bottomItems: visible.filter((item) => item.section === "bottom"),
    };
  }, [can, hasRole, roles, dynamicContext]);

  const isLoading =
    permissionsLoading ||
    (isMentor && mentorStatusLoading) ||
    companyAccessLoading;

  return {
    ...filtered,
    isMentorPending,
    isLoading,
  };
}
