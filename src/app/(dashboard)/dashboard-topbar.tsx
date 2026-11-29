"use client";

/**
 * The dashboard topbar with the mentor persona switcher. The topbar is a shared
 * layer and may not import the mentor feature, so the switcher is passed in
 * here. This is a client component so the server layout never loads the mentor
 * feature's index.
 */

import { AppTopbar } from "@/components/dashboard/app-topbar";
import { PersonaSwitcher } from "@/features/mentor";

export function DashboardTopbar() {
  return <AppTopbar personaSwitcher={<PersonaSwitcher />} />;
}
