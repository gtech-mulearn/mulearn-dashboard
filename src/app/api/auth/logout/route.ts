import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { endpoints } from "@/api/endpoints";
import { publicServerClient } from "@/api/server";
import { clearWhatsNewCookie } from "@/app/(dashboard)/whats-new-actions";
import { clearTourCookie } from "@/features/tour";
import {
  clearServerSession,
  deleteTokenCookieOnServer,
  REFRESH_TOKEN_COOKIE,
  TEMP_TOKEN_COOKIE,
} from "@/lib/auth/token-cookies";

export async function POST() {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE.name)?.value;

  if (refreshToken) {
    try {
      await publicServerClient.post(
        endpoints.auth.logout,
        { refreshToken },
        z.unknown(),
      );
    } catch (error) {
      console.error("Backend logout request failed:", error);
    }
  }

  // The helpers delete with the path and flags each cookie was set with
  // (lib/auth/token-cookies.ts), so the deletions actually match.
  clearServerSession(cookieStore);
  deleteTokenCookieOnServer(cookieStore, TEMP_TOKEN_COOKIE);

  await clearWhatsNewCookie();
  await clearTourCookie();

  return NextResponse.json({ success: true });
}
