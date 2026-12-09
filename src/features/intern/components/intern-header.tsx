"use client";

import {
  Award,
  CalendarDays,
  Check,
  Minus,
  Pause,
  TriangleAlert,
  Users,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useUserInfo, useUserProfile } from "@/features/auth";
import { useInternOverview } from "@/features/intern";
import { parseLevelNumber } from "@/features/profile/utils/level.utils";
import { cn } from "@/lib/utils";

interface StatusStyle {
  label: string;
  /** What the status means, shown as the badge tooltip. */
  hint: string;
  /** Pill colours. */
  pill: string;
  /** Avatar corner badge: its icon and colour. */
  icon: typeof Check;
  badge: string;
}

// The four values the backend can send in `intern_status`
// (utils/types.py InternStatus). ON_LEAVE only comes from approved leave,
// AT_RISK is set by a Lead or Admin, INACTIVE means the tenure ended.
const STATUS_STYLES: Record<string, StatusStyle> = {
  ACTIVE: {
    label: "Active",
    hint: "You're an active intern",
    pill: "border-success/30 text-success bg-success/10",
    icon: Check,
    badge: "bg-success text-white",
  },
  AT_RISK: {
    label: "At risk",
    hint: "Your lead has flagged you as at risk",
    pill: "border-warning/30 text-warning bg-warning/10",
    icon: TriangleAlert,
    badge: "bg-warning text-white",
  },
  ON_LEAVE: {
    label: "On leave",
    hint: "You're on approved leave",
    pill: "border-brand-blue/30 text-brand-blue bg-brand-blue/10",
    icon: Pause,
    badge: "bg-brand-blue text-white",
  },
  INACTIVE: {
    label: "Inactive",
    hint: "Your internship is no longer active",
    pill: "border-border text-muted-foreground bg-muted/50",
    icon: Minus,
    badge: "bg-muted-foreground text-white",
  },
};

function statusFor(status: string | undefined): StatusStyle | null {
  if (!status) return null;
  return (
    STATUS_STYLES[status] ?? {
      ...STATUS_STYLES.INACTIVE,
      label: status.replaceAll("_", " ").toLowerCase(),
    }
  );
}

function formatJoinDate(value: string | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, {
    month: "short",
    year: "numeric",
  });
}

function MetaItem({
  icon: Icon,
  children,
}: {
  icon: typeof Users;
  children: React.ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      {children}
    </span>
  );
}

export function InternHeader() {
  const { data: userInfo, isLoading: isUserLoading } = useUserInfo();
  const { data: profile, isLoading: isProfileLoading } = useUserProfile();
  const { data: overview, isLoading: isOverviewLoading } = useInternOverview();

  const isLoading = isUserLoading || isProfileLoading || isOverviewLoading;

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 rounded-2xl border border-border/60 bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-16 w-16 shrink-0 rounded-2xl" />
          <div className="space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-4 w-64 max-w-full" />
          </div>
        </div>
        <Skeleton className="h-7 w-24 rounded-full" />
      </div>
    );
  }

  const userDisplayName =
    profile?.full_name ||
    userInfo?.full_name ||
    profile?.muid ||
    userInfo?.muid ||
    "";
  const profilePic = profile?.profile_pic || userInfo?.profile_pic || null;
  // The API sends a string like "lvl3"; falls back to level 1 when missing.
  const userLevel = parseLevelNumber(profile?.level);
  const teamName = overview?.team?.name;
  const joined = formatJoinDate(overview?.join_date);
  const status = statusFor(overview?.status);

  const initials = userDisplayName
    .split(" ")
    .filter(Boolean)
    .map((part: string) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const StatusIcon = status?.icon;

  return (
    <header className="relative overflow-hidden rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
      {/* Soft brand wash; decorative only. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-linear-to-br from-brand-blue/5 via-transparent to-brand-purple/5"
      />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <div className="relative shrink-0">
            <Avatar className="h-16 w-16 rounded-2xl border-2 border-brand-blue/30 shadow-lg">
              {profilePic && (
                <AvatarImage
                  src={profilePic}
                  alt=""
                  className="rounded-2xl object-cover"
                />
              )}
              <AvatarFallback className="rounded-2xl bg-linear-to-br from-brand-purple to-brand-blue text-xl font-semibold text-white">
                {initials}
              </AvatarFallback>
            </Avatar>
            {status && StatusIcon && (
              <span
                title={status.hint}
                className="absolute -bottom-1 -right-1 rounded-full border border-border bg-background p-0.5"
              >
                <span
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full",
                    status.badge,
                  )}
                >
                  <StatusIcon className="h-3 w-3" aria-hidden="true" />
                </span>
              </span>
            )}
          </div>

          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Welcome
            </p>
            <h1 className="truncate text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {userDisplayName || "Intern"}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
              <MetaItem icon={Award}>Level {userLevel}</MetaItem>
              {teamName && <MetaItem icon={Users}>{teamName} team</MetaItem>}
              {joined && (
                <MetaItem icon={CalendarDays}>Intern since {joined}</MetaItem>
              )}
            </div>
          </div>
        </div>

        {status && (
          <Badge
            variant="outline"
            className={cn(
              "w-fit shrink-0 gap-2 rounded-full px-3 py-1 text-sm font-semibold",
              status.pill,
            )}
          >
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-current"
            />
            <span className="sr-only">Status: </span>
            <span title={status.hint}>{status.label}</span>
          </Badge>
        )}
      </div>
    </header>
  );
}
