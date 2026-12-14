/**
 * Onboarding Guard Component
 *
 * 📍 src/app/(dashboard)/onboarding-guard.tsx
 *
 * Client component that checks if user has completed onboarding.
 * Redirects to /onboarding/interests if domains are not set.
 *
 * Sends the tab to sign-in only when the session is over: there is no session signal, or the
 * user info request ended with a 401 (the API client got that after the backend refused the
 * refresh token, and has cleared the tokens). Any other failure, such as a refresh that couldn't
 * be done (kind "unavailable"), keeps the session and shows a retry (issue 0042). Going to /login
 * then would bounce through the proxy to the refresh route and lose the page the user was on.
 */

"use client";

import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import { ApiError } from "@/api";
import { SectionErrorFallback } from "@/components/ui/errors/SectionErrorFallback";
import { useUserInfo } from "@/features/auth";
import { authStore, isPublicDashboardRoute, ROLES } from "@/lib/auth";
import Loader from "../loading";

interface OnboardingGuardProps {
  children: ReactNode;
}

/** The user info request failed because the session is over, not because the backend is down. */
function endsSession(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

export function OnboardingGuard({ children }: OnboardingGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const {
    data: user,
    error,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useUserInfo();

  // Session signal: a live access token OR the session flag that outlives it.
  // When absent, there's nothing to refresh against → the user must log in.
  const hasSession = authStore.isAuthenticated();

  const isPublicRoute = isPublicDashboardRoute(pathname);
  const signInNeeded = !hasSession || (isError && endsSession(error));

  useEffect(() => {
    if (isPublicRoute) return;
    // Still resolving — the query is fetching (which also drives the API
    // client's token refresh + retry). Wait rather than redirecting.
    if (isLoading || isFetching) return;

    if (signInNeeded) {
      router.replace("/login");
      return;
    }
    // Any other failure keeps the session: the retry is rendered below.
    if (isError) return;

    // Session exists but user not resolved yet (query pending) — wait.
    if (!user) return;

    // Company users have their own onboarding/verification flow —
    // they skip the interests selection step entirely.
    const isCompany = user.roles.includes(ROLES.COMPANY);
    if (isCompany) return;

    // All other roles: redirect to interests onboarding if no domains selected
    if (!user.user_domains || user.user_domains.length === 0) {
      router.replace("/onboarding/interests");
    }
  }, [
    user,
    isLoading,
    isFetching,
    isError,
    signInNeeded,
    router,
    isPublicRoute,
  ]);

  // Show loading while checking auth state
  if (isLoading) {
    if (isPublicRoute) {
      return <>{children}</>;
    }
    return <Loader />;
  }

  if (isError && !signInNeeded && !isPublicRoute) {
    return (
      <div className="h-full flex items-center justify-center p-6">
        <SectionErrorFallback
          error={error}
          resetErrorBoundary={() => void refetch()}
        />
      </div>
    );
  }

  // Show loading while redirecting to login
  if (isError || !user) {
    if (isPublicRoute) {
      return <>{children}</>;
    }
    return <Loader />;
  }

  // Company users: always render (they manage onboarding on their own dashboard)
  const isCompany = user.roles.includes(ROLES.COMPANY);
  if (isCompany) {
    return <>{children}</>;
  }

  // Non-company: block render until domains are selected
  if (!user.user_domains || user.user_domains.length === 0) {
    if (isPublicRoute) {
      return <>{children}</>;
    }
    return <Loader />;
  }

  return <>{children}</>;
}
