"use client";

import { Gamepad2, type LucideIcon, Smartphone } from "lucide-react";
import type { ReactNode } from "react";
import { AppVersionItem } from "@/features/app-version";
import { GritMeterItem } from "@/features/grit-meter";
import { cn } from "@/lib/utils";

interface FeaturesClientProps {
  /** Mobile app versions are Admin-only, as on the backend. */
  isAdmin: boolean;
}

export function FeaturesClient({ isAdmin }: FeaturesClientProps) {
  return (
    <div className="w-full space-y-6">
      <FeatureCategory
        icon={Gamepad2}
        iconClassName="bg-purple-500/15 text-purple-600 dark:text-purple-400"
        title="Gamification"
        description="Features related to user levels, grit, activity tracking, and rewards."
      >
        <GritMeterItem />
      </FeatureCategory>

      {isAdmin && (
        <FeatureCategory
          icon={Smartphone}
          iconClassName="bg-brand-blue/15 text-brand-blue"
          title="Mobile app"
          description="Update prompts for the Android and iOS apps."
        >
          <AppVersionItem />
        </FeatureCategory>
      )}
    </div>
  );
}

function FeatureCategory({
  icon: Icon,
  iconClassName,
  title,
  description,
  children,
}: {
  icon: LucideIcon;
  iconClassName: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl border bg-card overflow-hidden shadow-2xs">
      {/* Category Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b bg-muted/30">
        <div className="flex items-center gap-2.5">
          <div
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-md",
              iconClassName,
            )}
          >
            <Icon className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">{title}</h3>
            <p className="text-xs text-muted-foreground">{description}</p>
          </div>
        </div>
      </div>

      {/* Category Feature List */}
      <div className="divide-y bg-card">{children}</div>
    </div>
  );
}
