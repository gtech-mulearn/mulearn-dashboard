"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { QueryErrorState } from "@/components/ui/query-error-state";
import { StateDisplay } from "@/components/ui/state-display";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { usePushCampaignAction, usePushCampaigns } from "../hooks";
import {
  CAMPAIGN_STATUS,
  campaignAudienceLabel,
  campaignWhen,
  canCancelCampaign,
  canSendCampaign,
} from "../lib/campaign-format";
import type { PushCampaign } from "../types";
import { PushCampaignSheet } from "./push-campaign-sheet";

interface PushCampaignsTableProps {
  /** The campaign whose sheet is open (controlled), e.g. one just created. */
  openId?: string | null;
  onOpenIdChange?: (id: string | null) => void;
}

export function PushCampaignsTable({
  openId: openIdProp,
  onOpenIdChange,
}: PushCampaignsTableProps = {}) {
  const {
    data: campaigns,
    isLoading,
    isError,
    error,
    refetch,
  } = usePushCampaigns();
  const action = usePushCampaignAction();
  const [pending, setPending] = useState<{
    campaign: PushCampaign;
    action: "send" | "cancel";
  } | null>(null);
  const [innerOpenId, setInnerOpenId] = useState<string | null>(null);
  const openId = openIdProp !== undefined ? openIdProp : innerOpenId;
  const setOpenId = onOpenIdChange ?? setInnerOpenId;

  if (isError && !campaigns) {
    return (
      <QueryErrorState
        title="Couldn't load push campaigns."
        error={error}
        onRetry={() => refetch()}
      />
    );
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!campaigns?.length) {
    return (
      <StateDisplay
        variant="no-results"
        title="No push campaigns yet"
        description="Create one to reach learners on their phones, now or at a set time."
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Campaign</TableHead>
            <TableHead>Audience</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Sent</TableHead>
            <TableHead className="text-right">Skipped</TableHead>
            <TableHead>When</TableHead>
            <TableHead>Created by</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {campaigns.map((c) => {
            const busy = action.isPending && action.variables?.id === c.id;
            return (
              <TableRow
                key={c.id}
                className="cursor-pointer"
                tabIndex={0}
                aria-label={`Open ${c.title}`}
                onClick={() => setOpenId(c.id)}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setOpenId(c.id);
                  }
                }}
              >
                <TableCell className="max-w-xs">
                  <p className="font-medium truncate">{c.title}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {c.body}
                  </p>
                </TableCell>
                <TableCell className="whitespace-nowrap text-sm">
                  {campaignAudienceLabel(c)}
                  <p className="text-xs text-muted-foreground">
                    ~{c.target_count.toLocaleString()} phones
                  </p>
                </TableCell>
                <TableCell>
                  <Badge variant={CAMPAIGN_STATUS[c.status].variant}>
                    {CAMPAIGN_STATUS[c.status].label}
                  </Badge>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {c.sent_count.toLocaleString()}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {c.skipped_count.toLocaleString()}
                  {c.failed_count > 0 && (
                    <p className="text-xs text-destructive">
                      {c.failed_count} failed
                    </p>
                  )}
                </TableCell>
                <TableCell className="whitespace-nowrap text-sm">
                  {campaignWhen(c)}
                </TableCell>
                <TableCell className="whitespace-nowrap text-sm">
                  {c.created_by ?? "—"}
                </TableCell>
                <TableCell
                  className="whitespace-nowrap text-right"
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                >
                  {canSendCampaign(c) && (
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        setPending({ campaign: c, action: "send" })
                      }
                    >
                      Send now
                    </Button>
                  )}
                  {canCancelCampaign(c) && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="ml-1"
                      disabled={busy}
                      onClick={() =>
                        setPending({ campaign: c, action: "cancel" })
                      }
                    >
                      Cancel
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <PushCampaignSheet
        campaign={campaigns.find((c) => c.id === openId) ?? null}
        busy={action.isPending}
        onOpenChange={(open) => {
          if (!open) setOpenId(null);
        }}
        onAction={(campaign, act) => setPending({ campaign, action: act })}
      />
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title={
          pending?.action === "send" ? "Send now?" : "Cancel this campaign?"
        }
        description={
          pending?.action === "send"
            ? `This goes to ${pending.campaign.target_count.toLocaleString()} phones.`
            : "Pushes not yet sent will not go out."
        }
        variant={pending?.action === "send" ? "default" : "destructive"}
        confirmLabel={pending?.action === "send" ? "Send" : "Cancel campaign"}
        cancelLabel={pending?.action === "send" ? undefined : "Keep campaign"}
        onConfirm={() => {
          if (pending) {
            action.mutate({ id: pending.campaign.id, action: pending.action });
          }
          setPending(null);
        }}
      />
    </div>
  );
}
