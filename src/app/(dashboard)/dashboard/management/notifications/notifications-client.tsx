"use client";

import {
  BellRing,
  ChartColumn,
  History,
  type LucideIcon,
  Megaphone,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CapabilityAccessCard } from "@/features/dynamic-type";
import {
  ActivityLogCard,
  AnnouncementsPanel,
  NOTIFICATION_MANAGE_TAB_LABELS,
  type NotificationManageTab,
  notificationManageTabs,
  parseNotificationManageTab,
} from "@/features/notification";
import {
  PushCampaignsPanel,
  PushDeliveryPanel,
  PushSettingsPanel,
} from "@/features/push";
import { CAPABILITIES } from "@/lib/auth/capabilities";

const TAB_ICONS: Record<NotificationManageTab, LucideIcon> = {
  announcements: Megaphone,
  push: BellRing,
  delivery: ChartColumn,
  activity: History,
  settings: SlidersHorizontal,
  access: ShieldCheck,
};

interface NotificationsManageClientProps {
  /** Admins change engine settings and see the Access tab. */
  isAdmin: boolean;
}

export function NotificationsManageClient({
  isAdmin,
}: NotificationsManageClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // The URL is the only tab state, so links and Back open the same tab.
  const activeTab = parseNotificationManageTab(searchParams.get("tab"), {
    isAdmin,
  });
  const tabs = notificationManageTabs({ isAdmin });

  function selectTab(value: string) {
    const tab = parseNotificationManageTab(value, { isAdmin });
    const params = new URLSearchParams(searchParams.toString());
    if (tab === "announcements") params.delete("tab");
    else params.set("tab", tab);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Announcements in the app and pushes to learners' phones, with a log of every change."
      />

      <Tabs value={activeTab} onValueChange={selectTab} className="gap-6">
        {/* Scrolls sideways on phones; the inset shadow is the baseline the
            active tab's underline sits on. */}
        <div className="-mx-4 overflow-x-auto px-4 shadow-[inset_0_-1px_0_var(--color-border)] [scrollbar-width:none] sm:mx-0 sm:px-0">
          <TabsList
            variant="line"
            aria-label="Notification tools"
            className="h-auto w-max gap-1 rounded-none p-0"
          >
            {tabs.map((tab) => {
              const Icon = TAB_ICONS[tab];
              return (
                <TabsTrigger
                  key={tab}
                  value={tab}
                  className="h-10 flex-none rounded-none px-3 after:bottom-0 group-data-[orientation=horizontal]/tabs:after:bottom-0"
                >
                  <Icon />
                  {NOTIFICATION_MANAGE_TAB_LABELS[tab]}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </div>

        {/* Radix mounts only the active panel, so one tab loads at a time. */}
        <TabsContent value="announcements">
          <AnnouncementsPanel />
        </TabsContent>
        <TabsContent value="push">
          <PushCampaignsPanel />
        </TabsContent>
        <TabsContent value="delivery">
          <PushDeliveryPanel />
        </TabsContent>
        <TabsContent value="activity">
          <ActivityLogCard />
        </TabsContent>
        <TabsContent value="settings">
          <PushSettingsPanel canEdit={isAdmin} />
        </TabsContent>
        {isAdmin && (
          <TabsContent value="access">
            <CapabilityAccessCard
              type={CAPABILITIES.PUSH_NOTIFICATIONS}
              title="Who can use Notifications"
              description="People you add here can send announcements and pushes, and see delivery and the activity log. Only Admins change settings or this list."
            />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
