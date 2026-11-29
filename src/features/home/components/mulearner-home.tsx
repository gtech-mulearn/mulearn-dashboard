"use client";

import { format } from "date-fns";
import { useState } from "react";
import { SectionErrorBoundary } from "@/components/layout/section-error-boundary";
import { useUserInfo, useUserProfile } from "@/features/auth";
import { useDashboardInterestGroups } from "@/features/interest-groups";
import { useDashboardCalendar, useLearnerHomeSummary } from "../hooks";
import { flattenDashboardCalendar } from "../utils";
import { EventCalendarCard } from "./event-calendar-card";
import { HeroCard } from "./hero-card";
import { InterestGroupsCard } from "./interest-groups-card";
import { KarmaEarnersCard } from "./karma-earners-card";
import { LearningCirclesCard } from "./learning-circles-card";
import { QuickActionRow } from "./quick-action-row";

export function MuLearnerHome() {
  const { data: userInfo } = useUserInfo();
  const { data: userProfile } = useUserProfile();
  const { data: interestGroups, isLoading: loadingGroups } =
    useDashboardInterestGroups();
  const { data: summary } = useLearnerHomeSummary();
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const { data: calendarData, isLoading: loadingCalendar } =
    useDashboardCalendar({
      month: format(calendarMonth, "MMMM"),
      year: calendarMonth.getFullYear(),
    });

  const displayName = userInfo?.full_name?.split(" ")[0] ?? "Learner";
  const groups = interestGroups ?? [];

  const circleCount = summary?.quick_action_counts.circles ?? 0;
  const rank = summary?.stats.rank ?? userProfile?.rank ?? null;
  const jobCount = summary?.quick_action_counts.job_openings ?? 0;

  return (
    <div className="space-y-5">
      {/* Desktop: Quick Actions at the top */}
      <div className="hidden lg:block">
        <SectionErrorBoundary name="quick-actions" variant="inline">
          <QuickActionRow circleCount={circleCount} jobCount={jobCount} />
        </SectionErrorBoundary>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_296px]">
        <div className="space-y-5">
          <SectionErrorBoundary name="hero">
            <HeroCard
              name={displayName}
              karma={summary?.stats.total_karma ?? 0}
              rank={rank}
              activeCircles={circleCount}
              streakDays={summary?.stats.streak_days ?? 0}
            />
          </SectionErrorBoundary>

          {/* Mobile: Quick Actions directly below HeroCard */}
          <div className="block lg:hidden">
            <SectionErrorBoundary name="quick-actions" variant="inline">
              <QuickActionRow circleCount={circleCount} jobCount={jobCount} />
            </SectionErrorBoundary>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[3fr_2fr]">
            <SectionErrorBoundary name="learning-circles">
              <LearningCirclesCard
                userInterestGroups={userProfile?.interest_groups}
              />
            </SectionErrorBoundary>
            <SectionErrorBoundary name="interest-groups">
              <InterestGroupsCard groups={groups} isLoading={loadingGroups} />
            </SectionErrorBoundary>
          </div>
        </div>
        {/* Right column: Calendar + Top Performers */}
        <div className="self-start lg:sticky lg:top-5 space-y-5">
          <div className="hidden lg:block">
            <SectionErrorBoundary name="event-calendar">
              <EventCalendarCard
                events={flattenDashboardCalendar(calendarData)}
                isLoading={loadingCalendar}
                onMonthChange={setCalendarMonth}
              />
            </SectionErrorBoundary>
          </div>
          <SectionErrorBoundary name="karma-earners">
            <KarmaEarnersCard />
          </SectionErrorBoundary>
        </div>
      </div>
    </div>
  );
}
