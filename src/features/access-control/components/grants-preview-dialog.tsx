"use client";

/**
 * What a new grant set would change, then saving it.
 *
 * 📍 src/features/access-control/components/grants-preview-dialog.tsx
 *
 * The preview comes from the server (`grants/preview/`), which knows how
 * many people hold the role; the save sends the same set (`PUT grants/`).
 */

import { Loader2, Minus, Plus, RefreshCw } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getApiResponseError } from "@/hooks/use-get-error";
import { scopeRuleLabel } from "../lib/labels";
import type { GrantsPreview } from "../schemas/access.schema";

function Line({
  icon,
  permission,
  detail,
}: {
  icon: ReactNode;
  permission: string;
  detail: string;
}) {
  return (
    <li className="flex items-center gap-2 text-sm">
      {icon}
      <span className="font-mono">{permission}</span>
      <span className="text-muted-foreground">· {detail}</span>
    </li>
  );
}

export function GrantsPreviewDialog({
  open,
  onOpenChange,
  roleTitle,
  preview,
  previewError,
  previewing,
  saving,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roleTitle: string;
  preview: GrantsPreview | undefined;
  previewError: unknown;
  previewing: boolean;
  saving: boolean;
  onSave: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const tooLong = reason.trim().length > 300;
  const nothing =
    !!preview &&
    preview.added.length + preview.removed.length + preview.changed.length ===
      0;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setReason("");
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-lg rounded-3xl border border-border bg-card">
        <DialogHeader>
          <DialogTitle>Review changes to {roleTitle}</DialogTitle>
          <DialogDescription>
            Nothing changes until you save. The change is recorded in the audit
            log and can be undone there.
          </DialogDescription>
        </DialogHeader>

        {previewing ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden /> Working out
            what changes…
          </p>
        ) : previewError ? (
          <p role="alert" className="text-sm text-destructive">
            {getApiResponseError(previewError, {
              fallback: "Couldn't preview these changes.",
            })}
          </p>
        ) : preview ? (
          <div className="space-y-4">
            <p className="text-sm">
              {preview.holders.toLocaleString("en-IN")}{" "}
              {preview.holders === 1 ? "person holds" : "people hold"} this
              role, so each change reaches{" "}
              {preview.holders === 1 ? "them" : "all of them"} at once.
            </p>
            {nothing && (
              <p className="text-sm text-muted-foreground">
                The grants already match. Nothing to save.
              </p>
            )}
            <ul className="space-y-1.5" aria-label="Changes">
              {preview.added.map((g) => (
                <Line
                  key={`a-${g.permission}`}
                  icon={
                    <Plus className="size-4 text-success" aria-label="Adding" />
                  }
                  permission={g.permission}
                  detail={scopeRuleLabel(g.scope_rule)}
                />
              ))}
              {preview.changed.map((g) => (
                <Line
                  key={`c-${g.permission}`}
                  icon={
                    <RefreshCw
                      className="size-4 text-warning"
                      aria-label="Changing"
                    />
                  }
                  permission={g.permission}
                  detail={`${scopeRuleLabel(g.from)} → ${scopeRuleLabel(g.to)}`}
                />
              ))}
              {preview.removed.map((g) => (
                <Line
                  key={`r-${g.permission}`}
                  icon={
                    <Minus
                      className="size-4 text-destructive"
                      aria-label="Removing"
                    />
                  }
                  permission={g.permission}
                  detail={scopeRuleLabel(g.scope_rule)}
                />
              ))}
            </ul>
            <div className="space-y-1.5">
              <Label htmlFor="grants-reason">Reason (optional)</Label>
              <Textarea
                id="grants-reason"
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Why this role changes"
                aria-invalid={tooLong}
              />
              {tooLong && (
                <p className="text-xs text-destructive">
                  At most 300 characters.
                </p>
              )}
            </div>
          </div>
        ) : null}

        <DialogFooter className="gap-3 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
          >
            Keep editing
          </Button>
          <Button
            type="button"
            disabled={!preview || nothing || previewing || saving || tooLong}
            onClick={() => onSave(reason)}
          >
            {saving ? "Saving…" : "Save grants"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
