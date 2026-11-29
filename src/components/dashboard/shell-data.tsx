"use client";

/**
 * Data the dashboard shell (sidebar, topbar, navigation) needs from features.
 *
 * The shell is a shared layer, which may not import a feature at all
 * (docs/architecture/04-module-rules.md, rule 4). So the dashboard layout reads
 * this data from the features and provides it here: see
 * src/app/(dashboard)/dashboard-shell-data.tsx.
 */

import { createContext, type ReactNode, useContext } from "react";
import type { DynamicNavContext } from "@/lib/nav-config";

/** The fields of the owner's company profile that the shell shows. */
export interface ShellCompanyProfile {
  name?: string | null;
  logo?: string | null;
  status?: string | null;
}

export interface ShellData {
  /** Owner, co-admin or company mentor of a company; null for none or while settling. */
  companyAccess: NonNullable<DynamicNavContext["companyAccess"]> | null;
  companyAccessLoading: boolean;
  /** The company profile, fetched only for the Company role (the owner). */
  companyProfile: ShellCompanyProfile | undefined;
  /** A Mentor whose mentor application is approved. */
  isMentorVerified: boolean;
  /** The mentor application status is loading, for a Mentor only. */
  mentorStatusLoading: boolean;
}

const ShellDataContext = createContext<ShellData | null>(null);

export function ShellDataProvider({
  value,
  children,
}: {
  value: ShellData;
  children: ReactNode;
}) {
  return (
    <ShellDataContext.Provider value={value}>
      {children}
    </ShellDataContext.Provider>
  );
}

export function useShellData(): ShellData {
  const value = useContext(ShellDataContext);
  if (!value) {
    throw new Error("useShellData must be used inside ShellDataProvider");
  }
  return value;
}
