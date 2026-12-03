"use client";

import { BellRing } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CapabilityAccessCard } from "@/features/dynamic-type/components/capability-access-card";
import { CAPABILITIES } from "@/lib/auth/capabilities";
import { PushCampaignDialog } from "./push-campaign-dialog";
import { PushCampaignsTable } from "./push-campaigns-table";
import { PushEngineSettings } from "./push-engine-settings";
import { PushStatsView } from "./push-stats";

interface PushAdminCardProps {
  canEditSettings?: boolean;
  canManageAccess?: boolean;
}

/** Mobile push: campaigns, engine settings, delivery activity, and access. */
export function PushAdminCard({
  canEditSettings = true,
  canManageAccess = false,
}: PushAdminCardProps) {
  const [composing, setComposing] = useState(false);
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <CardTitle className="text-base">Mobile push</CardTitle>
          <p className="text-xs text-muted-foreground">
            Notifications on learners' phones: campaigns you send, reminders the
            app sends on its own, and how they land.
          </p>
        </div>
        <Button
          id="push-new-campaign-btn"
          size="sm"
          onClick={() => setComposing(true)}
        >
          <BellRing className="h-4 w-4" />
          <span className="ml-1.5">New push</span>
        </Button>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="campaigns">
          <TabsList>
            <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
            <TabsTrigger value="activity">Delivery stats</TabsTrigger>
            {canManageAccess && (
              <TabsTrigger value="access">Access</TabsTrigger>
            )}
          </TabsList>
          <TabsContent value="campaigns" className="pt-4">
            <PushCampaignsTable />
          </TabsContent>
          <TabsContent value="settings" className="pt-4">
            <PushEngineSettings readOnly={!canEditSettings} />
          </TabsContent>
          <TabsContent value="activity" className="pt-4">
            <PushStatsView />
          </TabsContent>
          {canManageAccess && (
            <TabsContent value="access" className="pt-4">
              <CapabilityAccessCard
                type={CAPABILITIES.PUSH_NOTIFICATIONS}
                title="Notification control access"
                description="Search and select users who can open Notification Control, manage push campaigns, send test pushes, and view delivery stats. Engine settings remain Admin-only."
              />
            </TabsContent>
          )}
        </Tabs>
      </CardContent>
      <PushCampaignDialog open={composing} onOpenChange={setComposing} />
    </Card>
  );
}
