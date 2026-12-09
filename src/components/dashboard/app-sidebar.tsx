"use client";

import { ChevronDown, Lock, LogOut } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { VersionBadge } from "@/components/ui/version-badge";
// Direct imports on purpose: the sidebar renders on every page, and feature
// barrels aren't tree-shaken in this build (no package.json "sideEffects"), so
// importing @/features/company-jobs here would add ~800 KB of JS to most routes.
import { useCompanyAccess } from "@/features/company-jobs/hooks/use-company-access";
import { useCompanyProfile } from "@/features/company-jobs/hooks/use-company-profile";
import { ReplayTourButton } from "@/features/tour";
import { groupTourId } from "@/features/tour/lib/resolve-tour-element";
import { useFilteredNav } from "@/hooks/use-filtered-nav";
import { authStore } from "@/lib/auth";
import {
  isCompanyFeatureItem,
  isMentorFeatureItem,
  NAV_SUBGROUP_LABELS,
  type NavGroup,
  type NavItem,
  type NavSubgroupId,
} from "@/lib/nav-config";
import { cn } from "@/lib/utils";
import { useUIStore } from "@/stores/ui-store";

export function AppSidebar() {
  const pathname = usePathname();
  const { state, isMobile, setOpenMobile } = useSidebar();
  const { resolvedTheme } = useTheme();
  const {
    mainItems,
    managementGroups,
    defaultOpenGroup,
    expandAll,
    isMentorPending,
    bottomItems,
  } = useFilteredNav();
  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false);
  // Dropdown state lives in memory only: the sidebar stays mounted across
  // navigation, so it survives page changes and resets on a full reload.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});

  const isCollapsed = state === "collapsed";

  // Only an owner's company can be unverified: co-admin and company-mentor
  // access exists for verified companies only.
  const { role: companyRole } = useCompanyAccess();
  const isCompanyOwner = companyRole === "owner";
  const { profile: companyProfile } = useCompanyProfile({
    enabled: isCompanyOwner,
  });
  const isCompanyUnverified =
    !!companyProfile && companyProfile.status !== "verified";

  const handleLogout = useCallback(async () => {
    try {
      // Clear cookies server-side first: the HttpOnly refreshToken can't be removed
      // by client js-cookie, and if it lingers the proxy refreshes a new accessToken
      // and bounces /login back to /dashboard.
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      toast.error("Couldn't reach the server, logging out locally");
    } finally {
      await authStore.clearTokens();
      useUIStore.getState().resetUI();
      setIsLogoutDialogOpen(false);
      toast.success("Logged out successfully");
      // Hard redirect so the proxy re-evaluates with the cookies actually gone.
      window.location.href = "/login";
    }
  }, []);

  const isActive = useCallback(
    (href: string) => {
      return pathname === href;
    },
    [pathname],
  );

  const handleNavClick = useCallback(() => {
    if (isMobile) {
      setOpenMobile(false);
    }
  }, [isMobile, setOpenMobile]);

  const isPathWithin = useCallback(
    (href: string) => pathname === href || pathname.startsWith(`${href}/`),
    [pathname],
  );

  const toggle = (id: string, currentlyOpen: boolean) =>
    setToggled((prev) => ({ ...prev, [id]: !currentlyOpen }));

  // Opening a page reveals its workspace. Keyed on the pathname only (groups
  // are read through a ref), so a nav recompute never re-opens a workspace the
  // user just collapsed.
  const groupsRef = useRef(managementGroups);
  groupsRef.current = managementGroups;
  // biome-ignore lint/correctness/useExhaustiveDependencies: pathname is the intended trigger
  useEffect(() => {
    const current = groupsRef.current.find((group) =>
      group.items.some((item) => isPathWithin(item.href)),
    );
    if (current) setToggled((prev) => ({ ...prev, [current.id]: true }));
  }, [pathname]);

  const renderNavItem = (item: NavItem) => {
    const active = isActive(item.href);

    // Locked until the company is verified / the mentor is approved.
    const isRestrictedCompanyFeature =
      isCompanyOwner && isCompanyUnverified && isCompanyFeatureItem(item);
    const isRestrictedMentorFeature =
      isMentorPending && isMentorFeatureItem(item);
    const isRestricted =
      isRestrictedCompanyFeature || isRestrictedMentorFeature;

    const Icon = isRestricted ? Lock : item.icon;
    const rowContent = (
      <>
        <Icon
          className={cn(
            "w-5 h-5 shrink-0",
            isRestricted && "text-muted-foreground/70",
          )}
        />
        <span
          className={cn(
            "text-sm font-medium whitespace-nowrap flex items-center gap-2",
            isRestricted && "text-muted-foreground",
          )}
        >
          {item.title}
        </span>
      </>
    );

    return (
      <SidebarMenuItem key={item.id}>
        <SidebarMenuButton
          asChild
          isActive={active}
          tooltip={
            isRestrictedCompanyFeature
              ? "Available after company verification"
              : isRestrictedMentorFeature
                ? "Available after mentor approval"
                : item.title
          }
          className={cn(
            "rounded-xl h-auto py-2.5 px-3 gap-3 transition-all",
            active
              ? "!bg-brand-blue !text-primary-foreground !shadow-md"
              : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            isRestricted && "opacity-70",
          )}
        >
          {isRestrictedMentorFeature ? (
            // Not a link: these mentor pages need an approved application.
            <span
              aria-disabled="true"
              data-tour-id={item.id}
              className="cursor-not-allowed"
            >
              {rowContent}
            </span>
          ) : (
            <Link
              href={item.linkHref ?? item.href}
              prefetch={false}
              data-tour-id={item.id}
              onClick={handleNavClick}
            >
              {rowContent}
            </Link>
          )}
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  };

  const renderGroupItems = (group: NavGroup) => {
    // The company list is long; split it once it grows past a handful of rows.
    if (group.id !== "company" || group.items.length <= 6) {
      return group.items.map(renderNavItem);
    }
    return (Object.keys(NAV_SUBGROUP_LABELS) as NavSubgroupId[]).flatMap(
      (subgroup) => {
        const items = group.items.filter((item) => item.subgroup === subgroup);
        if (items.length === 0) return [];
        return [
          <li
            key={`sub-${subgroup}`}
            className="px-3 pt-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground/70"
          >
            {NAV_SUBGROUP_LABELS[subgroup]}
          </li>,
          ...items.map(renderNavItem),
        ];
      },
    );
  };

  const renderManagement = () => {
    // A single workspace: expanded, nothing to toggle. With two or more,
    // each is a dropdown below.
    if (expandAll) {
      return managementGroups.map((group, index) => (
        <SidebarGroup key={group.id} className="p-0 pt-2">
          {isCollapsed && index > 0 && <SidebarSeparator className="mx-0" />}
          <SidebarGroupLabel className={cn(isCollapsed && "sr-only")}>
            {group.label}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {renderGroupItems(group)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ));
    }

    return managementGroups.map((group, index) => {
      // One workspace starts open (staff: Management, others: their own),
      // the rest closed; the user's toggle (and landing on a page inside a
      // workspace) overrides that.
      const open =
        isCollapsed || (toggled[group.id] ?? group.id === defaultOpenGroup);
      return (
        <SidebarGroup key={group.id} className="p-0 pt-2">
          {isCollapsed && index > 0 && <SidebarSeparator className="mx-0" />}
          <SidebarGroupLabel asChild className={cn(isCollapsed && "sr-only")}>
            <button
              type="button"
              // The tour points here when a step's row sits in a closed workspace.
              data-tour-id={groupTourId(group.id)}
              aria-expanded={open}
              onClick={() => toggle(group.id, open)}
              className="w-full cursor-pointer justify-between hover:text-sidebar-foreground"
            >
              {group.label}
              <ChevronDown
                className={cn("transition-transform", !open && "-rotate-90")}
              />
            </button>
          </SidebarGroupLabel>
          {open && (
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {renderGroupItems(group)}
              </SidebarMenu>
            </SidebarGroupContent>
          )}
        </SidebarGroup>
      );
    });
  };

  return (
    <>
      <Sidebar
        collapsible="icon"
        variant="sidebar"
        className="!top-[68px] !h-[calc(100svh-68px)] !z-40 *:!rounded-none"
      >
        {isMobile && (
          <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-background">
            <Link href="/dashboard" className="flex items-center">
              <Image
                src={
                  resolvedTheme === "dark" ? "/logo-dark.webp" : "/logo.webp"
                }
                alt="μLearn"
                width={100}
                height={32}
                priority
                style={{ height: "auto" }}
                className="h-7 w-auto"
              />
            </Link>
            <SidebarTrigger className="rounded-full w-9 h-9 text-muted-foreground" />
          </div>
        )}
        <SidebarContent className={isCollapsed ? "p-2" : "p-3"}>
          <SidebarGroup className="p-0">
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {mainItems.map(renderNavItem)}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          {renderManagement()}
        </SidebarContent>

        <SidebarFooter
          className={cn(
            "border-t border-border space-y-1",
            isCollapsed ? "p-2" : "p-3",
          )}
        >
          <SidebarMenu className="gap-1">
            {bottomItems.map(renderNavItem)}
            <ReplayTourButton />
          </SidebarMenu>

          <Button
            variant="destructive"
            size="default"
            onClick={() => setIsLogoutDialogOpen(true)}
            aria-label="Logout"
            className={cn("w-full rounded-xl", isCollapsed && "justify-center")}
          >
            <LogOut className="w-5 h-5 shrink-0" />
            <span
              className={cn(
                "text-sm font-medium whitespace-nowrap",
                isCollapsed && "hidden",
              )}
            >
              Logout
            </span>
          </Button>

          {!isCollapsed && (
            <div className="px-3">
              <VersionBadge />
            </div>
          )}

          {!isCollapsed && (
            <div className="text-center text-[9px] text-muted-foreground">
              © {new Date().getFullYear()} μLearn Foundation. All rights
              reserved.
            </div>
          )}
        </SidebarFooter>
      </Sidebar>

      <ConfirmDialog
        open={isLogoutDialogOpen}
        onOpenChange={setIsLogoutDialogOpen}
        title="Logout"
        description="Are you sure you want to log out?"
        onConfirm={handleLogout}
        confirmLabel="Logout"
      />
    </>
  );
}
