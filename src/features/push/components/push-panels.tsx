"use client";

import { BellRing } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PushCampaignDialog } from "./push-campaign-dialog";
import { PushCampaignsTable } from "./push-campaigns-table";
import { PushEngineSettings } from "./push-engine-settings";
import { PushStatsView } from "./push-stats";

/** Push campaigns tab: the list, and New push next to it. */
export function PushCampaignsPanel() {
  const [composing, setComposing] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Pushes you send to learners&apos; phones, now or at a set time.
        </p>
        <Button
          id="push-new-campaign-btn"
          className="self-start sm:self-auto"
          onClick={() => setComposing(true)}
        >
          <BellRing className="h-4 w-4" />
          New push
        </Button>
      </div>
      <Card className="py-0">
        <CardContent className="px-0 sm:px-2">
          <PushCampaignsTable openId={openId} onOpenIdChange={setOpenId} />
        </CardContent>
      </Card>
      <PushCampaignDialog
        open={composing}
        onOpenChange={setComposing}
        // Show what was created: open its details.
        onCreated={(campaign) => setOpenId(campaign.id)}
      />
    </div>
  );
}

/** Delivery tab: how every push landed, automatic ones included. */
export function PushDeliveryPanel() {
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        How pushes landed over the last two weeks, campaigns and the app&apos;s
        own reminders together, and why some were skipped.
      </p>
      <Card>
        <CardContent>
          <PushStatsView />
        </CardContent>
      </Card>
    </div>
  );
}

/** Settings tab: the push engine. Only Admins can change it. */
export function PushSettingsPanel({ canEdit }: { canEdit: boolean }) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Limits, reminders and the copy the app&apos;s automatic pushes use.
      </p>
      <Card>
        <CardContent>
          <PushEngineSettings readOnly={!canEdit} />
        </CardContent>
      </Card>
    </div>
  );
}
