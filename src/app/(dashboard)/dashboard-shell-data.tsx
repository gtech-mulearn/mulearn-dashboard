"use client";

/**
 * Reads the company and mentor data the dashboard shell needs from those
 * features, and provides it to the shell through ShellDataProvider. The shell
 * is a shared layer and may not import features itself.
 *
 * Each query keeps the gating the shell used before: the company profile is
 * fetched only for the Company role (the owner), and the mentor application
 * status only for a Mentor.
 */

import { type ReactNode, useMemo } from "react";
import {
  type ShellData,
  ShellDataProvider,
} from "@/components/dashboard/shell-data";
import { useCompanyAccess, useCompanyProfile } from "@/features/company-jobs";
import { useMentorApplicationStatus } from "@/features/mentor";
import { usePermissions } from "@/hooks/use-permissions";
import { ROLES } from "@/lib/auth/roles";

export function DashboardShellData({ children }: { children: ReactNode }) {
  const { hasRole } = usePermissions();
  const isMentor = hasRole([ROLES.MENTOR]);
  const isCompany = hasRole([ROLES.COMPANY]);

  const { data: mentorStatus, isLoading: mentorStatusLoading } =
    useMentorApplicationStatus(isMentor);
  // Owners, co-admins and company mentors all get company entries, but only
  // the owner holds the Company role.
  const { role: companyAccess, isLoading: companyAccessLoading } =
    useCompanyAccess();
  const { profile: companyProfile } = useCompanyProfile({
    enabled: isCompany,
  });

  const isMentorVerified = isMentor && mentorStatus?.status === "APPROVED";

  const value: ShellData = useMemo(
    () => ({
      companyAccess,
      companyAccessLoading,
      companyProfile,
      isMentorVerified,
      mentorStatusLoading: isMentor && mentorStatusLoading,
    }),
    [
      companyAccess,
      companyAccessLoading,
      companyProfile,
      isMentorVerified,
      isMentor,
      mentorStatusLoading,
    ],
  );

  return <ShellDataProvider value={value}>{children}</ShellDataProvider>;
}
