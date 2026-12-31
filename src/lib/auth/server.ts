/**
 * Server-Side Auth Utilities
 *
 * 📍 src/lib/auth/server.ts
 *
 * Functions for server-side authentication and authorization.
 * Use in Server Components, Server Actions, and Route Handlers.
 *
 * These functions call the backend API with the JWT from cookies
 * and provide strongly-typed user data with role information.
 */

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { serverApiClient } from "../../api/server";
import type { Permission } from "./permissions";
import { hasAnyRole, hasPermission } from "./permissions";
import { ADMIN_ROLES } from "./roles";

/**
 * Check if the user has a session: an access token, or a refresh token the
 * browser can exchange for one (the access token lasts only 15 minutes).
 * Useful for lightweight checks in Server Components/Layouts; the tokens are
 * not verified.
 *
 * @returns true if there is a session, false otherwise.
 */
export async function isAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  return !!(
    cookieStore.get("accessToken")?.value ||
    cookieStore.get("refreshToken")?.value
  );
}

// ─── Types ──────────────────────────────────────────────────

export interface ServerUser {
  muid: string;
  full_name: string;
  email: string;
  roles: string[];
  /** Dynamic capabilities; older user-info responses omit it. */
  dynamic_type?: string[];
  profile_pic: string | null;
  exist_in_guild: boolean;
  user_domains: string[];
  user_endgoals: string[];
}

// ─── Server Auth Functions ──────────────────────────────────

/**
 * Get the current authenticated user from a Server Component.
 * Fetches user info from the backend using the JWT in cookies.
 *
 * Results are cached for 60 seconds via Next.js `fetch` cache
 * and tagged with "user-info" for targeted revalidation.
 *
 * @returns The user object, or `null` if not authenticated.
 *
 * @example
 * ```tsx
 * // In a Server Component
 * const user = await getServerUser();
 * if (!user) redirect("/login");
 * ```
 */
export async function getServerUser(): Promise<ServerUser | null> {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get("refreshToken")?.value;

  if (!refreshToken) return null;

  try {
    return await serverApiClient.get<ServerUser>(
      "/api/v1/dashboard/user/info/",
      undefined,
      { next: { revalidate: 60, tags: ["user-info"] } },
    );
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error(
        "[auth/server] Failed to fetch user info:",
        error instanceof Error ? error.message : error,
      );
    }
    return null;
  }
}

/**
 * Require authentication in a Server Component.
 * Redirects to `/login` if not authenticated.
 *
 * @returns The authenticated user.
 *
 * @example
 * ```tsx
 * export default async function DashboardPage() {
 *   const user = await requireAuth();
 *   return <p>Welcome, {user.full_name}</p>;
 * }
 * ```
 */
export async function requireAuth(): Promise<ServerUser> {
  const user = await getServerUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

/**
 * Require specific roles in a Server Component.
 * Redirects to `/dashboard` with `unauthorized=true` if the user
 * doesn't have at least one of the required roles.
 *
 * @param allowedRoles - Array of role values. User must have at least one.
 * @returns The authenticated and authorized user.
 *
 * @example
 * ```tsx
 * import { ROLES } from "@/lib/auth";
 *
 * export default async function AdminPage() {
 *   const user = await requireRole([ROLES.ADMIN]);
 *   // This code only runs for admins
 * }
 * ```
 */
export async function requireRole(
  allowedRoles: readonly string[],
): Promise<ServerUser> {
  const user = await requireAuth();

  if (allowedRoles.length > 0 && !hasAnyRole(user.roles, allowedRoles)) {
    redirect("/dashboard?unauthorized=true");
  }

  return user;
}

/**
 * Require either a static role from `allowedRoles` OR a dynamic predicate
 * match (e.g. per-IG `"{code} IGLead"` or cluster-lead roles).
 * Mirrors `proxy.ts` route-access evaluation on the server.
 */
export async function requireRoleOrDynamic(
  allowedRoles: readonly string[],
  dynamicCheck: (userRoles: readonly string[]) => boolean,
): Promise<ServerUser> {
  const user = await requireAuth();

  const hasStatic =
    allowedRoles.length > 0 && hasAnyRole(user.roles, allowedRoles);
  const hasDynamic = dynamicCheck(user.roles);

  if (!hasStatic && !hasDynamic) {
    redirect("/dashboard?unauthorized=true");
  }

  return user;
}

/**
 * Require a specific permission in a Server Component.
 * Redirects to `/dashboard` with `unauthorized=true` if the user
 * doesn't have the required permission.
 *
 * @param permission - A permission key from the PERMISSIONS map.
 * @returns The authenticated and authorized user.
 *
 * @example
 * ```tsx
 * export default async function UserManagementPage() {
 *   const user = await requirePermission("users:list");
 *   // This code only runs for roles that have users:list permission
 * }
 * ```
 */
export async function requirePermission(
  permission: Permission,
): Promise<ServerUser> {
  const user = await requireAuth();

  if (!hasPermission(user.roles, permission)) {
    redirect("/dashboard?unauthorized=true");
  }

  return user;
}

/**
 * Check whether a user holds a dynamic capability (via `DynamicUser` or
 * `DynamicRole`, surfaced in `user.dynamic_type`), or is an Admin when
 * `allowAdmin` is true.
 */
export function hasCapability(
  user: Pick<ServerUser, "roles" | "dynamic_type">,
  capability: string,
  { allowAdmin = true }: { allowAdmin?: boolean } = {},
): boolean {
  if (allowAdmin && hasAnyRole(user.roles, ADMIN_ROLES)) {
    return true;
  }
  return (user.dynamic_type ?? []).includes(capability);
}

/**
 * Require a dynamic capability in a Server Component.
 * Redirects to `/dashboard?unauthorized=true` when the user lacks it.
 */
export async function requireCapability(
  capability: string,
  options?: { allowAdmin?: boolean },
): Promise<ServerUser> {
  const user = await requireAuth();

  if (!hasCapability(user, capability, options)) {
    redirect("/dashboard?unauthorized=true");
  }

  return user;
}
