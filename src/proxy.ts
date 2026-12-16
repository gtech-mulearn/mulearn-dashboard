/**
 * Next.js Proxy
 *
 * 📍 src/proxy.ts
 *
 * Route protection with 2-tier authentication and authorization:
 *   Tier 1: Cookie existence check (is user logged in?)
 *   Tier 2: JWT role extraction + route-access map (does user have the right role?)
 *
 * This is Layer 1 of the 4-layer RBAC system.
 * It runs on the edge before any page renders.
 *
 * IMPORTANT: JWT is decoded (base64) here, NOT verified (no secret key on edge).
 * Verification happens at the backend API layer (Layer 4).
 * This layer prevents unauthorized page renders, not unauthorized data access.
 */

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { isPublicDashboardRoute } from "@/lib/auth/public-routes";
import { findRouteConfig } from "@/lib/auth/route-access";
import { PATH_SEPARATORS } from "@/lib/route-param";

// ─── Single Source of Truth ────────────────────────────────
// The route→role map and role constants live in src/lib/auth (route-access.ts,
// roles.ts) and are imported here. Both modules are pure TS object literals with
// no Node/edge-incompatible dependencies, so they bundle safely into the proxy.
// Do NOT re-inline the map here — keep one source of truth.

// ─── Route Classification ──────────────────────────────────

const AUTH_ROUTES = [
  "/",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
];

const ONBOARDING_ROUTES = ["/onboarding/organization", "/onboarding/interests"];

// ─── Helper Functions ──────────────────────────────────────

/**
 * An encoded `/`, `?`, `#` or `\` in a page address. Next hands a page each route param encoded,
 * and the page decodes it once with `routeParam()` (src/lib/route-param.ts). Decoded, such a
 * param would hold a path separator, a query or a fragment, and a path written inline in a
 * feature's API file (dashboard #714) would call another endpoint than the one it names.
 * `routeParam()` already keeps such a value encoded; this check answers 400 first, as a second
 * layer until #714 encodes those paths. It applies to every path the proxy sees. Ids, UUIDs and
 * slugs never hold these. A muid can (the backend builds it from the full name, keeping all but
 * spaces), so such a person's profile and μJourney pages can't be opened by their address. The
 * profile page couldn't before either; the μJourney page could for `?` and `#`. The list is
 * `PATH_SEPARATORS`, which `routeParam()` uses too: once #714 lands, taking `?` and `#` out of it
 * lets them through in both places.
 */
const ENCODED_SEPARATOR = new RegExp(
  PATH_SEPARATORS.map((char) => encodeURIComponent(char)).join("|"),
  "i",
);

function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

function isOnboardingRoute(pathname: string): boolean {
  return ONBOARDING_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

function isProtectedRoute(pathname: string): boolean {
  // Public dashboard routes (mujourney, search, interest-groups, public
  // profile) are viewable without auth — single source of truth in public-routes.ts.
  if (isPublicDashboardRoute(pathname)) {
    return false;
  }

  return (
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/profile") ||
    pathname.startsWith("/settings") ||
    pathname.startsWith("/admin")
  );
}

function isAuthenticated(request: NextRequest): boolean {
  const accessToken = request.cookies.get("accessToken");
  const refreshToken = request.cookies.get("refreshToken");
  return !!(accessToken?.value || refreshToken?.value);
}

/**
 * The route the user was trying to reach, formatted as a `ruri` value:
 * pathname without its leading slash, WITH the query string kept.
 *
 * Keeping the query is load-bearing for OAuth returns. Discord sends the user
 * to /dashboard/connect-discord?code=… and that page is worthless without
 * `code` — if a detour through login/refresh drops it, the page renders its
 * idle state and the connection silently never happens. Codes are single-use
 * and short-lived, so a dropped one cannot be replayed.
 */
function returnUriFor(request: NextRequest): string {
  return `${request.nextUrl.pathname.slice(1)}${request.nextUrl.search}`;
}

/**
 * Decode a JWT payload without verification.
 * Safe for edge runtime — no crypto needed.
 * Returns the parsed payload object, or null on failure.
 */
function decodeTokenPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    // Base64url decode the payload (middle part)
    const payload = parts[1];
    const padded = payload.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = atob(padded);
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

/**
 * True when the access token is unusable: malformed, or its `expiry` claim is
 * in the past. Treated the same as a missing cookie so the recovery flow can
 * mint a fresh token via the refresh route BEFORE the page renders. Without
 * this, a present-but-expired cookie slips past recovery and the client guard
 * gets stuck bouncing /dashboard ⇄ /login (a stuck loading screen).
 */
function isAccessTokenExpired(token: string): boolean {
  const parsed = decodeTokenPayload(token);
  if (!parsed) return true;
  const expiry = parsed.expiry;
  if (typeof expiry === "string" || typeof expiry === "number") {
    const expiryDate = new Date(expiry);
    // Invalid/unparseable date → fail open (treat as not-expired) and let the
    // backend reject it, rather than risk a refresh→render→refresh loop.
    if (!Number.isNaN(expiryDate.getTime())) {
      return expiryDate < new Date();
    }
  }
  // No expiry claim → can't prove it's valid; let the backend be the judge.
  return false;
}

/**
 * Decode JWT payload without verification and return roles.
 * Returns an empty array for malformed or expired tokens.
 */
function extractRolesFromToken(token: string): string[] {
  const parsed = decodeTokenPayload(token);
  if (!parsed) return [];

  // Expired tokens grant no roles.
  const expiry = parsed.expiry;
  if (typeof expiry === "string" || typeof expiry === "number") {
    const expiryDate = new Date(expiry);
    if (!Number.isNaN(expiryDate.getTime()) && expiryDate < new Date()) {
      return [];
    }
  }

  return Array.isArray(parsed.roles) ? (parsed.roles as string[]) : [];
}

// ─── Middleware ─────────────────────────────────────────────

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Before anything else, files with extensions included: config.matcher sends every path under
  // /dashboard and /profile here, dotted or not, for this check alone.
  if (ENCODED_SEPARATOR.test(pathname)) {
    return new NextResponse("This address isn't valid.", { status: 400 });
  }

  const isLoggedIn = isAuthenticated(request);

  // Skip static assets, API routes, and files with extensions
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  // ── Auth routes: redirect logged-in users to dashboard ──
  if (isLoggedIn && isAuthRoute(pathname)) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // ── Onboarding routes: require auth only ────────────────
  if (isOnboardingRoute(pathname)) {
    if (!isLoggedIn) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    return NextResponse.next();
  }

  // ── Protected routes: require login ─────────────────────
  if (isProtectedRoute(pathname)) {
    if (!isLoggedIn) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("ruri", returnUriFor(request));
      return NextResponse.redirect(loginUrl);
    }

    // ── Access-token recovery (ALL protected routes) ─────
    // isLoggedIn is true when EITHER accessToken or refreshToken exists. When
    // the short-lived accessToken (and the client-readable isAuthenticated
    // flag) have expired but the longer-lived refreshToken survives, restore
    // them via the server refresh endpoint BEFORE rendering. This MUST run for
    // "any authenticated user" routes (roles: []) too — not only role-gated
    // ones. Otherwise the page renders, the client guard sees no isAuthenticated
    // flag and pushes to /login, and the proxy bounces /login back to /dashboard
    // (refreshToken still present) — an infinite redirect loop that presents as
    // a stuck loading screen.
    //
    // Recover when the accessToken cookie is missing OR holds an expired/
    // malformed JWT. The cookie and its JWT both last 15 minutes
    // (src/lib/auth/token-cookies.ts), but clock skew, and older 24-hour
    // cookies still in some browsers, mean a present-but-expired cookie still
    // happens — it must trigger recovery too, not slip through to a render that
    // loops.
    const accessToken = request.cookies.get("accessToken")?.value;
    if (!accessToken || isAccessTokenExpired(accessToken)) {
      const refreshUrl = new URL("/api/auth/refresh", request.url);
      refreshUrl.searchParams.set("ruri", returnUriFor(request));
      return NextResponse.redirect(refreshUrl);
    }

    // ── Role-based route protection (Layer 1 RBAC) ────────
    const routeConfig = findRouteConfig(pathname);

    if (routeConfig && routeConfig.roles.length > 0) {
      const userRoles = extractRolesFromToken(accessToken);
      const hasStaticRole = routeConfig.roles.some((r) =>
        userRoles.includes(r),
      );
      // Dynamic check: per-IG/campus roles like "{code} IGLead" /
      // "{code} CampusIGLead" — defined alongside the route in route-access.ts.
      const hasDynamicRole = routeConfig.dynamicCheck?.(userRoles) ?? false;
      const hasAccess = hasStaticRole || hasDynamicRole;

      if (!hasAccess) {
        // Redirect to dashboard with unauthorized flag
        const url = new URL("/dashboard", request.url);
        url.searchParams.set("unauthorized", "true");
        return NextResponse.redirect(url);
      }
    }
  }

  return NextResponse.next();
}

// ─── Matcher Configuration ─────────────────────────────────

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (images, etc.)
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\..*|api).*)",
    /*
     * And every path under the two prefixes that hold the dynamic routes, dotted ones too, for the
     * encoded-separator check (ENCODED_SEPARATOR). A dotted path still skips everything else.
     */
    "/dashboard/:path*",
    "/profile/:path*",
  ],
};
