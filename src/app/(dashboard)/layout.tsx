/**
 * Dashboard Layout
 *
 * 📍 src/app/(dashboard)/layout.tsx
 *
 * Layout for dashboard and protected routes.
 * Includes sidebar navigation, onboarding guard, and RBAC unauthorized handler.
 */

import { type ReactNode, Suspense } from "react";
import { UnauthorizedHandler } from "@/components/auth";
import { AppSidebar } from "@/components/dashboard/app-sidebar";
import { DashboardOverlays } from "@/components/dashboard/dashboard-overlays";
import { DashboardSidebarProvider } from "@/components/dashboard/sidebar-provider";
import { DashboardContent } from "@/components/layout/dashboard-content";
import { SectionErrorBoundary } from "@/components/layout/section-error-boundary";
import { getTourState } from "@/features/tour";
import { getLatestChangelogEntry, shouldShowWhatsNew } from "@/lib/whats-new";
import { DashboardShellData } from "./dashboard-shell-data";
import { DashboardTopbar } from "./dashboard-topbar";
import { OnboardingGuard } from "./onboarding-guard";
import {
  dismissWhatsNew,
  getWhatsNewState,
  markWhatsNewSeen,
} from "./whats-new-actions";

interface DashboardLayoutProps {
  children: ReactNode;
}

export default async function DashboardLayout({
  children,
}: DashboardLayoutProps) {
  const [entry, state, tourState] = await Promise.all([
    getLatestChangelogEntry(),
    getWhatsNewState(),
    getTourState(),
  ]);
  const shouldShow = shouldShowWhatsNew(entry, state);

  return (
    <OnboardingGuard>
      {/* Catches ?unauthorized=true from middleware RBAC redirects */}
      <Suspense fallback={null}>
        <UnauthorizedHandler />
      </Suspense>
      <DashboardSidebarProvider>
        {/* Company and mentor data for the shell; the tour in DashboardOverlays reads it too. */}
        <DashboardShellData>
          <main className="min-h-screen bg-muted/40">
            {/* The shell renders above (dashboard)/error.tsx, so a crash in it would lose the whole
                page; each piece gets its own compact boundary. */}
            <SectionErrorBoundary name="topbar" variant="inline">
              <DashboardTopbar />
            </SectionErrorBoundary>
            <SectionErrorBoundary name="sidebar" variant="inline">
              <AppSidebar />
            </SectionErrorBoundary>
            <DashboardContent>{children}</DashboardContent>
            <DashboardOverlays
              entry={entry}
              whatsNewOpen={shouldShow}
              onWhatsNewSeen={markWhatsNewSeen}
              onWhatsNewDismiss={dismissWhatsNew}
              tourInitialState={tourState}
            />
          </main>
        </DashboardShellData>
      </DashboardSidebarProvider>
    </OnboardingGuard>
  );
}
