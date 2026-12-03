"use client";

import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  CAMPAIGN_STATUS,
  campaignAudienceLabel,
  canCancelCampaign,
  canSendCampaign,
  formatCampaignTime,
} from "../lib/campaign-format";
import type { PushCampaign } from "../types";

interface PushCampaignSheetProps {
  campaign: PushCampaign | null;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onAction: (campaign: PushCampaign, action: "send" | "cancel") => void;
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-2.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-semibold tabular-nums">
        {value.toLocaleString()}
      </p>
    </div>
  );
}

/** One campaign: the message, who it reaches, how it landed, what's next. */
export function PushCampaignSheet({
  campaign: c,
  busy,
  onOpenChange,
  onAction,
}: PushCampaignSheetProps) {
  return (
    <Sheet open={c !== null} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-lg">
        {c && (
          <>
            <SheetHeader className="gap-3 border-b pr-12">
              <Badge
                variant={CAMPAIGN_STATUS[c.status].variant}
                className="w-fit"
              >
                {CAMPAIGN_STATUS[c.status].label}
              </Badge>
              <SheetTitle className="text-lg leading-snug break-words">
                {c.title}
              </SheetTitle>
              <SheetDescription>
                To {campaignAudienceLabel(c)} · ~
                {c.target_count.toLocaleString()} phones
              </SheetDescription>
            </SheetHeader>

            <div className="space-y-6 p-4">
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-sm font-medium break-words">{c.title}</p>
                <p className="mt-0.5 text-sm whitespace-pre-wrap break-words text-muted-foreground">
                  {c.body}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <Count label="Sent" value={c.sent_count} />
                <Count label="Skipped" value={c.skipped_count} />
                <Count label="Failed" value={c.failed_count} />
              </div>

              <dl className="divide-y rounded-lg border px-4">
                {c.route && <Detail label="Opens">{c.route}</Detail>}
                {c.scheduled_at && (
                  <Detail label="Scheduled for">
                    {formatCampaignTime(c.scheduled_at)}
                  </Detail>
                )}
                {c.sent_at && (
                  <Detail label="Sent">{formatCampaignTime(c.sent_at)}</Detail>
                )}
                <Detail label="Quiet hours">
                  {c.respect_quiet_hours ? "Respected" : "Ignored"}
                </Detail>
                <Detail label="Created">
                  {formatCampaignTime(c.created_at)}
                  {c.created_by && (
                    <span className="block text-xs text-muted-foreground">
                      by {c.created_by}
                    </span>
                  )}
                </Detail>
              </dl>
            </div>

            {(canSendCampaign(c) || canCancelCampaign(c)) && (
              <SheetFooter className="flex-row justify-end border-t">
                {canCancelCampaign(c) && (
                  <Button
                    variant="ghost"
                    className="bg-none bg-clip-border text-destructive hover:bg-destructive/10 hover:text-destructive"
                    disabled={busy}
                    onClick={() => onAction(c, "cancel")}
                  >
                    Cancel campaign
                  </Button>
                )}
                {canSendCampaign(c) && (
                  <Button disabled={busy} onClick={() => onAction(c, "send")}>
                    Send now
                  </Button>
                )}
              </SheetFooter>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
