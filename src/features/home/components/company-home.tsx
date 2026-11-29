"use client";

import { format } from "date-fns";
import { useState } from "react";
import { SectionErrorBoundary } from "@/components/layout/section-error-boundary";
import { useCompanyOnboardingStatus, useUserInfo } from "@/features/auth";
import { useCompanyProfile, useJobs } from "@/features/company-jobs";
import { ROLES } from "@/lib/auth";
import { useCompanyHomeSummary, useDashboardCalendar } from "../hooks";
import { flattenDashboardCalendar } from "../utils";
import { ActiveJobListingsCard } from "./company/active-job-listings-card";
import { CompanyHeroCard } from "./company/company-hero-card";
import { CompanyStatCards } from "./company/company-stat-cards";
import { TalentPoolCard } from "./company/talent-pool-card";
import { EventCalendarCard } from "./event-calendar-card";

export function CompanyHome() {
  const { data: userInfo } = useUserInfo();
  const isCompany = userInfo?.roles?.includes(ROLES.COMPANY) ?? false;
  const { data: companyStatus } = useCompanyOnboardingStatus(isCompany);
  const { isLoading: profileLoading } = useCompanyProfile();
  const { data: jobsData, isLoading: jobsLoading } = useJobs({ perPage: 100 });
  const { data: summary, isLoading: summaryLoading } = useCompanyHomeSummary();
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const { data: calendarData, isLoading: loadingCalendar } =
    useDashboardCalendar({
      month: format(calendarMonth, "MMMM"),
      year: calendarMonth.getFullYear(),
    });

  const jobsPosted =
    summary?.quick_stats?.jobs_posted ?? jobsData?.pagination?.count ?? 0;

  const quickStats = summary?.quick_stats ?? {
    jobs_posted: jobsPosted,
    total_views: 0,
    applications: 0,
    hired: 0,
  };

  const status = companyStatus?.status?.toLowerCase();
  const isVerified =
    companyStatus?.verified === true ||
    companyStatus?.is_verified === true ||
    status === "approved" ||
    status === "active" ||
    status === "verified";

  return (
    <div className="space-y-5">
      <SectionErrorBoundary name="company-hero">
        <CompanyHeroCard
          jobsPosted={jobsPosted}
          isLoading={jobsLoading || profileLoading}
          isVerified={isVerified}
        />
      </SectionErrorBoundary>
      <SectionErrorBoundary name="company-stats">
        <CompanyStatCards
          quickStats={quickStats}
          isLoading={summaryLoading}
          isVerified={isVerified}
        />
      </SectionErrorBoundary>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_296px]">
        <SectionErrorBoundary name="job-listings">
          <ActiveJobListingsCard isVerified={isVerified} />
        </SectionErrorBoundary>
        <div className="space-y-5">
          <SectionErrorBoundary name="event-calendar">
            <EventCalendarCard
              events={flattenDashboardCalendar(calendarData)}
              isLoading={loadingCalendar}
              onMonthChange={setCalendarMonth}
            />
          </SectionErrorBoundary>
          <SectionErrorBoundary name="talent-pool">
            <TalentPoolCard
              talentPool={summary?.talent_pool}
              isLoading={summaryLoading}
              isVerified={isVerified}
            />
          </SectionErrorBoundary>
        </div>
      </div>
    </div>
  );
}
