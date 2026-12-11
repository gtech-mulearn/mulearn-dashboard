"use client";

/**
 * useTour
 *
 * 📍 src/features/tour/hooks/use-tour.ts
 *
 * Core launch/skip/complete logic (§6.1, §7.6 of docs/features/tour.md).
 * Reuses the same client-side hooks `useFilteredNav`/`app-sidebar.tsx`
 * already use for role/verification state, instead of re-deriving it —
 * mentor/company verification live behind their own queries, not on the
 * server-fetched user object.
 */

import { usePathname } from "next/navigation";
import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { useSidebar } from "@/components/ui/sidebar";
import { useUserInfo } from "@/features/auth";
import { useCompanyProfile } from "@/features/company-jobs";
import { useMentorApplicationStatus } from "@/features/mentor";
import { useFilteredNav } from "@/hooks/use-filtered-nav";
import { usePermissions } from "@/hooks/use-permissions";
import { getRoleHomePath } from "@/lib/auth";
import { ROLES } from "@/lib/auth/roles";
import { recordTourOutcome, resetPageTours } from "../actions";
import {
  PAGE_TOURS_SKIP_KEY,
  PAGE_TOURS_TOGGLE_EVENT,
  TOUR_VERSIONS,
} from "../constants";
import { buildSteps } from "../lib/build-steps";
import { isAnyTourActive, launchDriver } from "../lib/driver-adapter";
import {
  latestPageTourVersion,
  PAGE_TOUR_REGISTRY,
} from "../lib/page-tour-registry";
import { resolveTourKey, TOUR_HOME_ROUTE } from "../lib/resolve-tour-key";
import { TOUR_STEP_REGISTRY } from "../lib/step-registry";
import { waitForMobileSheet } from "../lib/wait-for-sheet";
import type {
  PageTourKey,
  TourCookiePayload,
  TourKey,
  TourOutcome,
  TourStep,
  TourStepContext,
} from "../types";

/**
 * Shared role/verification-derived context, used by both the auto-launch
 * hook and the manual-replay hook so they resolve the exact same tour key
 * and step list without duplicating the mentor/company query wiring.
 */
function useTourResolution() {
  const { data: user } = useUserInfo();
  const { can, roles, hasRole } = usePermissions();

  const isMentor = hasRole([ROLES.MENTOR]);
  const { data: mentorStatus } = useMentorApplicationStatus(isMentor);
  const isMentorVerified = isMentor && mentorStatus?.status === "APPROVED";

  const isCompany = hasRole([ROLES.COMPANY]);
  const { profile: companyProfile } = useCompanyProfile({
    enabled: isCompany,
  });
  const isCompanyVerified = companyProfile?.status === "verified";

  const tourKey: TourKey | null = user ? resolveTourKey(user.roles) : null;

  const ctx: TourStepContext = useMemo(
    () => ({ roles, can, isMentorVerified, isCompanyVerified }),
    [roles, can, isMentorVerified, isCompanyVerified],
  );

  return { user, tourKey, ctx };
}

/**
 * Same source of truth `AppSidebar` renders from — a step whose `navId`
 * isn't in this set has no nav item for this user (role/company-gated out)
 * and must be dropped, independent of the sidebar's open/collapsed state.
 */
function useVisibleNavIds() {
  const { mainItems, managementItems, bottomItems } = useFilteredNav();
  return useMemo(
    () =>
      new Set(
        [...mainItems, ...managementItems, ...bottomItems].map((i) => i.id),
      ),
    [mainItems, managementItems, bottomItems],
  );
}

function useCommitOutcome() {
  return useCallback(
    async (
      key: TourKey | PageTourKey,
      version: number,
      outcome: TourOutcome,
    ) => {
      await recordTourOutcome(key, version, outcome);
    },
    [],
  );
}

/**
 * Mobile-only: open/close the off-canvas sidebar sheet to match whatever
 * step is being shown next, waiting for it to visually settle before
 * driver.js measures the target. No-op on desktop, where the sidebar is
 * always on-screen and every step's element is already reachable.
 */
function useMobileStepPreparer() {
  const { isMobile, openMobile, setOpenMobile } = useSidebar();
  const isMobileRef = useRef(isMobile);
  const openMobileRef = useRef(openMobile);
  const openedByTourRef = useRef(false);

  useEffect(() => {
    isMobileRef.current = isMobile;
  }, [isMobile]);
  useEffect(() => {
    openMobileRef.current = openMobile;
  }, [openMobile]);

  const prepareStep = useCallback(
    async (step: TourStep) => {
      if (!isMobileRef.current) return;
      const needsSidebar = !step.centered;

      if (needsSidebar) {
        if (!openMobileRef.current) {
          openedByTourRef.current = true;
          setOpenMobile(true);
        }
        await waitForMobileSheet(true);
      } else if (openMobileRef.current && openedByTourRef.current) {
        openedByTourRef.current = false;
        setOpenMobile(false);
        await waitForMobileSheet(false);
      }
    },
    [setOpenMobile],
  );

  return prepareStep;
}

interface UseTourOptions {
  /**
   * Owned by `TourController` and shared by `useTour`/`usePageTour`, so a
   * home-tour skip/finish is seen by page tours without a reload.
   */
  state: TourCookiePayload;
  setState: Dispatch<SetStateAction<TourCookiePayload>>;
  /**
   * True while a blocking overlay (e.g. the What's New popup) is open.
   * Kept as an explicit dep — rather than a one-off DOM query at effect-run
   * time — so closing that overlay re-fires this effect and the tour
   * launches right after, instead of never launching this session.
   */
  blocked?: boolean;
}

/**
 * Auto-launch hook — mount exactly once (in `TourController`, itself
 * mounted once in the dashboard layout). A second mounted instance would
 * run a second, independent launch effect and double-init driver.js.
 */
export function useTour({ state, setState, blocked = false }: UseTourOptions) {
  const pathname = usePathname();
  const { user, tourKey, ctx } = useTourResolution();
  const visibleNavIds = useVisibleNavIds();
  const prepareStep = useMobileStepPreparer();

  const hasLaunchedRef = useRef(false);

  const commitOutcomeBase = useCommitOutcome();
  const commitOutcome = useCallback(
    async (key: TourKey, outcome: TourOutcome) => {
      // Skipping/finishing the home tour also dismisses all page tours.
      const pageVersion = latestPageTourVersion();
      setState((prev) => ({
        ...prev,
        [key]: { version: TOUR_VERSIONS[key], outcome },
        [PAGE_TOURS_SKIP_KEY]: { version: pageVersion, outcome },
      }));
      // Sequential: each action rewrites the whole cookie from its last value.
      await commitOutcomeBase(key, TOUR_VERSIONS[key], outcome);
      await commitOutcomeBase(PAGE_TOURS_SKIP_KEY, pageVersion, outcome);
    },
    [commitOutcomeBase, setState],
  );

  useEffect(() => {
    if (!tourKey || hasLaunchedRef.current || !user) return;
    // Starts on `/dashboard` or wherever login lands this role (intern,
    // campus, zonal and district users never see `/dashboard` first).
    if (
      pathname !== TOUR_HOME_ROUTE[tourKey] &&
      pathname !== getRoleHomePath(user.roles)
    ) {
      return;
    }
    if (blocked) return;
    // Radix primitives (used throughout this codebase) set this attribute.
    if (document.querySelector('[role="dialog"][data-state="open"]')) return;
    if (isAnyTourActive()) return;

    const seen = state[tourKey];
    if (seen && seen.version >= TOUR_VERSIONS[tourKey]) return;

    const resolvedSteps = buildSteps(TOUR_STEP_REGISTRY[tourKey], ctx).filter(
      (s) => {
        if (s.centered) return true;
        if (s.navId) return visibleNavIds.has(s.navId);
        if (s.elementId) {
          return !!document.querySelector(`[data-tour-id="${s.elementId}"]`);
        }
        return false;
      },
    );
    if (resolvedSteps.length === 0) return;

    hasLaunchedRef.current = true;
    launchDriver(resolvedSteps, {
      onSkip: () => void commitOutcome(tourKey, "skipped"),
      onComplete: () => void commitOutcome(tourKey, "completed"),
      prepareStep,
    });
  }, [
    tourKey,
    pathname,
    state,
    user,
    ctx,
    visibleNavIds,
    commitOutcome,
    blocked,
    prepareStep,
  ]);

  return { tourKey };
}

/**
 * Manual-replay hook — used by `ReplayTourButton`. Independent of `useTour`
 * (no shared state, no launch effect) so mounting it alongside the
 * auto-launch controller never causes a double `driver.js` init; it always
 * launches the full current-version step list, ignoring the stored cookie
 * version (§6.3). Finish writes the home key and re-enables page tours;
 * Skip only dismisses page tours.
 */
export function useReplayTour() {
  const { tourKey, ctx } = useTourResolution();
  const visibleNavIds = useVisibleNavIds();
  const prepareStep = useMobileStepPreparer();
  const commitOutcome = useCommitOutcome();

  const replay = useCallback(() => {
    if (!tourKey) return;
    const resolvedSteps = buildSteps(TOUR_STEP_REGISTRY[tourKey], ctx).filter(
      (s) => {
        if (s.centered) return true;
        if (s.navId) return visibleNavIds.has(s.navId);
        if (s.elementId) {
          return !!document.querySelector(`[data-tour-id="${s.elementId}"]`);
        }
        return false;
      },
    );
    if (resolvedSteps.length === 0) return;

    // Replay end decides page tours: Finish turns them back on, Skip turns
    // them off. The home-tour key itself is only written on Finish (§6.3).
    const togglePageTours = (enabled: boolean) =>
      window.dispatchEvent(
        new CustomEvent(PAGE_TOURS_TOGGLE_EVENT, { detail: { enabled } }),
      );

    launchDriver(resolvedSteps, {
      onSkip: () => togglePageTours(false),
      onComplete: async () => {
        // Sequential: each action rewrites the whole cookie from its last value.
        await commitOutcome(tourKey, TOUR_VERSIONS[tourKey], "completed");
        await resetPageTours();
        togglePageTours(true);
      },
      prepareStep,
    });
  }, [tourKey, ctx, visibleNavIds, commitOutcome, prepareStep]);

  return { replay, canReplay: !!tourKey };
}

/**
 * Auto-launch hook for in-page tours — mirrors `useTour` but keys off the
 * current pathname against `PAGE_TOUR_REGISTRY` instead of role -> tour key,
 * and targets page-body elements (`elementId`) rather than sidebar nav
 * items. Mounted once alongside `useTour` in `TourController`; a route
 * change re-runs the effect (new `pathname`) rather than remounting.
 *
 * No mobile-sidebar-sheet prep here — page-tour targets live in page
 * content, which is on-screen regardless of sidebar open/collapsed state.
 */
export function usePageTour({
  state,
  setState,
  blocked = false,
}: UseTourOptions) {
  const pathname = usePathname();
  const { user, ctx } = useTourResolution();

  const launchedForPathRef = useRef<string | null>(null);

  const commitOutcomeBase = useCommitOutcome();
  const commitOutcome = useCallback(
    async (key: PageTourKey, version: number, outcome: TourOutcome) => {
      setState((prev) => ({ ...prev, [key]: { version, outcome } }));
      await commitOutcomeBase(key, version, outcome);
    },
    [commitOutcomeBase, setState],
  );

  // Sidebar replay ended (`useReplayTour`): Finish re-enables, Skip dismisses.
  useEffect(() => {
    const onToggle = (e: Event) => {
      if ((e as CustomEvent<{ enabled: boolean }>).detail.enabled) {
        launchedForPathRef.current = null;
        setState(({ [PAGE_TOURS_SKIP_KEY]: _dismissed, ...rest }) => rest);
      } else {
        void commitOutcome(
          PAGE_TOURS_SKIP_KEY,
          latestPageTourVersion(),
          "skipped",
        );
      }
    };
    window.addEventListener(PAGE_TOURS_TOGGLE_EVENT, onToggle);
    return () => window.removeEventListener(PAGE_TOURS_TOGGLE_EVENT, onToggle);
  }, [setState, commitOutcome]);

  useEffect(() => {
    const config = PAGE_TOUR_REGISTRY[pathname];
    if (!config || !user) return;
    if (launchedForPathRef.current === pathname) return;
    if (blocked) return;
    if (document.querySelector('[role="dialog"][data-state="open"]')) return;
    if (isAnyTourActive()) return;

    const dismissed = state[PAGE_TOURS_SKIP_KEY];
    if (dismissed && dismissed.version >= config.version) return;

    const allowedSteps = buildSteps(config.steps, ctx);
    const wantsTargets = allowedSteps.some((s) => !s.centered);
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    // Pages that show a spinner while loading render their targets late; wait
    // for them (up to ~5s) instead of launching with only the centered intro.
    const tryLaunch = () => {
      if (isAnyTourActive()) return;
      const resolvedSteps = allowedSteps.filter((s) => {
        if (s.centered) return true;
        const selector = s.navId ?? s.elementId;
        return (
          !!selector && !!document.querySelector(`[data-tour-id="${selector}"]`)
        );
      });
      const hasTargets = resolvedSteps.some((s) => !s.centered);
      if (wantsTargets && !hasTargets && attempts < 10) {
        attempts += 1;
        timer = setTimeout(tryLaunch, 500);
        return;
      }
      if (resolvedSteps.length === 0) return;

      launchedForPathRef.current = pathname;
      launchDriver(resolvedSteps, {
        onSkip: () =>
          void commitOutcome(
            PAGE_TOURS_SKIP_KEY,
            latestPageTourVersion(),
            "skipped",
          ),
        onComplete: () =>
          void commitOutcome(
            PAGE_TOURS_SKIP_KEY,
            latestPageTourVersion(),
            "completed",
          ),
      });
    };
    tryLaunch();
    return () => clearTimeout(timer);
  }, [pathname, user, ctx, state, blocked, commitOutcome]);
}
