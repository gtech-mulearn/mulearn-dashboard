"use client";

import { Calendar, Users } from "lucide-react";
import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useUserInfo, useUserProfile } from "@/features/auth";
import { useInternOverview } from "@/features/intern";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  ACTIVE: "border-success/30 text-success bg-success/5",
  AT_RISK: "border-warning/30 text-warning bg-warning/5",
  ON_LEAVE: "border-brand-blue/30 text-brand-blue bg-brand-blue/5",
  INACTIVE: "border-border text-muted-foreground bg-muted/50",
};

export function InternHeader() {
  const { data: userInfo, isLoading: isUserLoading } = useUserInfo();
  const { data: profile, isLoading: isProfileLoading } = useUserProfile();
  const { data: overview, isLoading: isOverviewLoading } = useInternOverview();

  const isLoading = isUserLoading || isProfileLoading || isOverviewLoading;

  if (isLoading) {
    return (
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <Skeleton className="w-16 h-16 rounded-2xl" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Skeleton className="h-10 w-28 rounded-full" />
          <Skeleton className="h-8 w-24 rounded-full" />
        </div>
      </div>
    );
  }

  const userDisplayName =
    profile?.full_name ||
    userInfo?.full_name ||
    profile?.muid ||
    userInfo?.muid ||
    "";
  const userStatus = overview?.status;
  const statusStyle = STATUS_STYLES[userStatus ?? ""] ?? STATUS_STYLES.INACTIVE;
  const userLevel = profile?.level;
  const profilePic = profile?.profile_pic || userInfo?.profile_pic || null;

  const initials = userDisplayName
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
      <div className="flex items-center gap-4">
        <div className="relative">
          <Avatar className="w-16 h-16 rounded-2xl border-2 border-brand-blue/30 shadow-lg">
            {profilePic && (
              <AvatarImage
                src={profilePic}
                alt={userDisplayName}
                className="rounded-2xl object-cover"
              />
            )}
            <AvatarFallback className="rounded-2xl bg-gradient-to-br from-brand-purple to-brand-blue text-white text-xl font-bold">
              {initials}
            </AvatarFallback>
          </Avatar>
          {userStatus === "ACTIVE" && (
            <div className="absolute -bottom-1 -right-1 bg-background rounded-full p-0.5 border border-border">
              <div className="w-5 h-5 rounded-full bg-success flex items-center justify-center text-[10px] text-white font-bold">
                ✓
              </div>
            </div>
          )}
        </div>
        <div>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground flex items-center gap-2">
            Welcome back, {userDisplayName}
          </h2>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 mt-1">
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
              {userLevel}
            </span>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {overview?.team && (
          <Link href="/dashboard/intern/team">
            <Button
              size="lg"
              variant="outline"
              className="gap-2 text-xs tracking-widest"
            >
              <Users className="w-4 h-4" />
              My Team
            </Button>
          </Link>
        )}
        <Link href="/dashboard/intern/leave">
          <Button
            size="lg"
            variant="default"
            className="gap-2 text-xs tracking-widest shadow-lg"
          >
            <Calendar className="w-4 h-4" />
            Leave Desk
          </Button>
        </Link>
        {userStatus && (
          <Badge
            variant="outline"
            className={cn(
              "px-4 py-1.5 text-sm font-bold rounded-full",
              statusStyle,
            )}
          >
            <div className="w-2 h-2 rounded-full bg-current mr-2 animate-pulse" />
            {userStatus.replaceAll("_", " ")}
          </Badge>
        )}
      </div>
    </div>
  );
}
