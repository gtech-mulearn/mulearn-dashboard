/**
 * Each separately loaded widget on the dashboard home sits in its own
 * SectionErrorBoundary: when one throws, it shows the retry state and every
 * other widget on the page still renders (issue 0025).
 *
 * The widgets and data hooks are stubbed; what is under test is the
 * composition in each role's home view.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { errorLogger } from "@/lib/error-handling/error-logging.service";
import { CompanyHome } from "./company-home";
import { EnablerHome } from "./enabler-home";
import { HomePage } from "./home-page";
import { MentorHome } from "./mentor-home";

const { crashing, stub, query } = vi.hoisted(() => {
  const crashing = new Set<string>();
  const stub = (name: string) =>
    function Stub() {
      if (crashing.has(name)) throw new Error(`${name} crashed`);
      return <div>{`widget:${name}`}</div>;
    };
  const query =
    (data: unknown = undefined) =>
    () => ({
      data,
      isLoading: false,
      error: null,
    });
  return { crashing, stub, query };
});

// ── Data hooks ───────────────────────────────────────────────────────────────
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/features/auth", () => ({
  useUserInfo: query({ full_name: "Test User", roles: [] }),
  useUserProfile: query(),
  useCompanyOnboardingStatus: query(),
}));
vi.mock("@/hooks/use-permissions", () => ({
  usePermissions: () => ({ roles: ["Student"], isLoading: false }),
}));
vi.mock("@/features/interest-groups", () => ({
  useDashboardInterestGroups: query([]),
}));
vi.mock("@/features/campus-manage/hooks", () => ({
  useCampusOverview: query(),
  useCampusLeaderboard: query(),
}));
vi.mock("@/features/company-jobs", () => ({
  useCompanyProfile: query(),
  useJobs: query(),
}));
vi.mock("@/features/mentor", () => ({
  AvailabilitySlotPicker: stub("availability"),
  MentorOnboardingForm: stub("onboarding-form"),
  deriveOnboardingState: () => "verified",
  isMentorDeactivatedError: () => false,
  mentorTierLabel: (tier: string) => tier,
  scheduleHasOverlap: () => false,
  useAvailabilitySlots: query([]),
  useCreateAvailabilitySlots: () => ({ mutate: vi.fn(), isPending: false }),
  useMentorApplication: query({ mentor_tier: "IG_MENTOR" }),
  useMentorApplicationById: query(),
  useMentorOverview: query({ scopes: [{ metrics: {} }] }),
  useMentorPersonalAnalytics: query(),
  useMentorSessions: query([]),
}));
vi.mock("../hooks", () => ({
  useCampusHomeSummary: query(),
  useCompanyHomeSummary: query(),
  useDashboardCalendar: query(),
  useLearnerHomeSummary: query(),
}));

// ── Widgets ──────────────────────────────────────────────────────────────────
vi.mock("./verification-status-banner", () => ({
  VerificationStatusBanner: stub("verification-banner"),
}));
vi.mock("./event-calendar-card", () => ({
  EventCalendarCard: stub("calendar"),
}));
vi.mock("./hero-card", () => ({ HeroCard: stub("hero") }));
vi.mock("./quick-action-row", () => ({
  QuickActionRow: stub("quick-actions"),
}));
vi.mock("./learning-circles-card", () => ({
  LearningCirclesCard: stub("learning-circles"),
}));
vi.mock("./interest-groups-card", () => ({
  InterestGroupsCard: stub("interest-groups"),
}));
vi.mock("./karma-earners-card", () => ({
  KarmaEarnersCard: stub("karma-earners"),
}));
vi.mock("@/features/campus/components", () => ({
  WeeklyKarmaCard: stub("weekly-karma"),
}));
vi.mock("./campus/campus-stat-cards", () => ({
  CampusStatCards: stub("campus-stats"),
}));
vi.mock("./campus/member-funnel-card", () => ({
  MemberFunnelCard: stub("member-funnel"),
}));
vi.mock("./campus/circle-health-card", () => ({
  CircleHealthCard: stub("circle-health"),
}));
vi.mock("./campus/top-students-card", () => ({
  TopStudentsCard: stub("top-students"),
}));
vi.mock("./campus/recent-activity-card", () => ({
  RecentActivityCard: stub("recent-activity"),
}));
vi.mock("./company/company-hero-card", () => ({
  CompanyHeroCard: stub("company-hero"),
}));
vi.mock("./company/company-stat-cards", () => ({
  CompanyStatCards: stub("company-stats"),
}));
vi.mock("./company/active-job-listings-card", () => ({
  ActiveJobListingsCard: stub("job-listings"),
}));
vi.mock("./company/talent-pool-card", () => ({
  TalentPoolCard: stub("talent-pool"),
}));
vi.mock("./mentor/mentor-hero-card", () => ({
  MentorHeroCard: stub("mentor-hero"),
}));
vi.mock("./mentor/mentor-stat-cards", () => ({
  MentorStatCards: stub("mentor-stats"),
}));
vi.mock("./mentor/upcoming-sessions-card", () => ({
  UpcomingSessionsCard: stub("upcoming-sessions"),
}));
vi.mock("./mentor/session-requests-card", () => ({
  SessionRequestsCard: stub("session-requests"),
}));
vi.mock("./mentor/my-igs-card", () => ({ MyIgsCard: stub("my-igs") }));
vi.mock("./mentor/mentor-setup-prompt", () => ({
  MentorSetupPrompt: stub("setup-prompt"),
}));

// Slots wrapped with variant="inline" (a banner and a row of actions).
const COMPACT_SLOTS = new Set(["verification-banner", "quick-actions"]);

function renderPage(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

beforeEach(() => {
  crashing.clear();
  vi.spyOn(errorLogger, "logError").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

const views: {
  name: string;
  ui: () => ReactNode;
  widgets: string[];
}[] = [
  {
    name: "dashboard home (learner view)",
    ui: () => <HomePage />,
    widgets: [
      "verification-banner",
      "quick-actions",
      "hero",
      "learning-circles",
      "interest-groups",
      "calendar",
      "karma-earners",
    ],
  },
  {
    name: "enabler home",
    ui: () => <EnablerHome />,
    widgets: [
      "campus-stats",
      "member-funnel",
      "calendar",
      "circle-health",
      "weekly-karma",
      "top-students",
      "recent-activity",
    ],
  },
  {
    name: "company home",
    ui: () => <CompanyHome />,
    widgets: [
      "company-hero",
      "company-stats",
      "job-listings",
      "calendar",
      "talent-pool",
    ],
  },
  {
    name: "mentor home",
    ui: () => <MentorHome />,
    widgets: [
      "mentor-hero",
      "mentor-stats",
      "upcoming-sessions",
      "session-requests",
      "calendar",
      "availability",
      "my-igs",
    ],
  },
];

describe.each(views)("$name", ({ ui, widgets }) => {
  it("renders every widget when nothing fails", () => {
    renderPage(ui());

    for (const w of widgets) {
      expect(screen.getAllByText(`widget:${w}`).length).toBeGreaterThan(0);
    }
    expect(
      screen.queryByText("Section Failed to Load"),
    ).not.toBeInTheDocument();
  });

  it.each(
    widgets,
  )("a failing %s shows the retry state and its siblings still render", (failing) => {
    crashing.add(failing);
    renderPage(ui());

    // QuickActionRow renders twice (desktop + mobile), each in its own boundary.
    if (COMPACT_SLOTS.has(failing)) {
      // Small slots get the compact fallback, not the 300px card.
      expect(screen.getAllByText("Error").length).toBeGreaterThan(0);
      expect(
        screen.getAllByRole("button", { name: "Retry" }).length,
      ).toBeGreaterThan(0);
      expect(
        screen.queryByText("Section Failed to Load"),
      ).not.toBeInTheDocument();
    } else {
      expect(
        screen.getAllByText("Section Failed to Load").length,
      ).toBeGreaterThan(0);
      expect(
        screen.getAllByRole("button", { name: /Retry Loading/ }).length,
      ).toBeGreaterThan(0);
    }
    // The failing widget is replaced, not shown next to its fallback.
    expect(screen.queryByText(`widget:${failing}`)).not.toBeInTheDocument();
    for (const w of widgets.filter((name) => name !== failing)) {
      expect(screen.getAllByText(`widget:${w}`).length).toBeGreaterThan(0);
    }
  });
});
