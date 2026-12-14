"use client";

import { LogOut, Settings, UserRound } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useTheme } from "next-themes";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ThemeToggle } from "@/app/theme-toggle";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { GameProgressBar } from "@/features/mujourney/components/GameProgressBar";
import { NotificationPopover } from "@/features/notification";
import { announceSignedOut, authStore, ROLES } from "@/lib/auth";
import { useUserInfo } from "@/lib/auth/use-user-info";
import { useUIStore } from "@/stores/ui-store";
import { useShellData } from "./shell-data";

function getInitials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
}

interface AppTopbarProps {
  /**
   * The mentor persona switcher, shown to Mentors. The dashboard layout passes
   * it in: the topbar is a shared layer and may not import the mentor feature
   * (docs/architecture/04-module-rules.md, rule 4).
   */
  personaSwitcher?: ReactNode;
}

export function AppTopbar({ personaSwitcher }: AppTopbarProps) {
  const [mounted, setMounted] = useState(false);
  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false);
  const { data, isLoading, dataUpdatedAt } = useUserInfo();
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      // Sign out on the server first: the route sends the refresh token to the
      // backend's logout and clears the HttpOnly what's-new and tour cookies,
      // which the page can't. The token cookies are readable
      // (lib/auth/token-cookies.ts), so clearTokens() below removes them even
      // when the server can't be reached: a refresh token left behind would let
      // the proxy refresh and bounce /login back to /dashboard.
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      toast.error("Couldn't reach the server, logging out locally");
    } finally {
      await authStore.clearTokens();
      announceSignedOut();
      useUIStore.getState().resetUI();
      setIsLogoutDialogOpen(false);
      toast.success("Logged out successfully");
      // Hard redirect so the proxy re-evaluates with the cookies actually gone.
      window.location.href = "/login";
    }
  }, []);

  // Company accounts: show the company profile (name + logo) in the topbar,
  // not the logged-in creator's personal details. The dashboard layout fetches
  // the company profile for users with the Company role only (see ./shell-data).
  const isCompany = data?.roles?.includes(ROLES.COMPANY) ?? false;
  const isMentor = data?.roles?.includes(ROLES.MENTOR) ?? false;
  const { companyProfile } = useShellData();

  const displayName =
    isCompany && companyProfile?.name ? companyProfile.name : data?.full_name;
  const displayImage =
    isCompany && companyProfile?.logo
      ? companyProfile.logo
      : data?.profile_pic
        ? `${data.profile_pic}?v=${dataUpdatedAt}`
        : undefined;
  const displaySubtitle = isCompany ? "Company" : (data?.muid ?? "");

  return (
    <header className="fixed top-0 left-0 right-0 z-[50] h-17 bg-background border-b border-border flex items-center pl-4 pr-2 md:pr-3 justify-between gap-4">
      <div className="flex items-center gap-2">
        <SidebarTrigger className="rounded-full w-9 h-9 text-muted-foreground" />
        <Link href="/dashboard" className="flex items-center">
          <Image
            src={
              mounted && resolvedTheme === "dark"
                ? "/logo-dark.webp"
                : "/logo.webp"
            }
            alt="μLearn"
            width={100}
            height={32}
            priority
            style={{ height: "auto" }}
            className="h-7 w-auto"
          />
        </Link>
      </div>

      <div className="flex items-center gap-2">
        <div className="hidden md:flex">
          <GameProgressBar />
        </div>
        {mounted && isMentor && personaSwitcher}
        <ThemeToggle />
        {/* Signed-in users only: its queries are private, and a 401 for a
            visitor on a public page would redirect them to /login. */}
        {mounted && data && <NotificationPopover />}
        {!mounted || isLoading ? (
          <div className="flex items-center gap-2 pr-1">
            <Skeleton className="w-8 h-8 rounded-full" />
            <div className="hidden sm:flex flex-col gap-1">
              <Skeleton className="w-20 h-3 rounded" />
              <Skeleton className="w-14 h-2.5 rounded" />
            </div>
          </div>
        ) : data ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Account menu"
                className="flex items-center pr-1 rounded-full cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Avatar className="w-8 h-8 shrink-0">
                  <AvatarImage src={displayImage} alt={displayName ?? ""} />
                  <AvatarFallback className="text-xs font-semibold">
                    {getInitials(displayName ?? "")}
                  </AvatarFallback>
                </Avatar>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold truncate">
                  {displayName}
                </span>
                <span className="text-xs font-normal text-muted-foreground">
                  {displaySubtitle}
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/dashboard/profile">
                  <UserRound className="mr-2 h-4 w-4" />
                  Profile
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/dashboard/settings">
                  <Settings className="mr-2 h-4 w-4" />
                  Settings
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => setIsLogoutDialogOpen(true)}
                className="text-destructive focus:text-destructive"
              >
                <LogOut className="mr-2 h-4 w-4" />
                Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <div className="flex items-center gap-2 pr-1">
            <Link
              href="/login"
              className="text-sm font-medium px-3 py-1.5 rounded-md text-foreground hover:bg-muted transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/register"
              className="text-sm font-medium px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              Sign up
            </Link>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={isLogoutDialogOpen}
        onOpenChange={setIsLogoutDialogOpen}
        title="Logout"
        description="Are you sure you want to log out?"
        onConfirm={handleLogout}
        confirmLabel="Logout"
      />
    </header>
  );
}
