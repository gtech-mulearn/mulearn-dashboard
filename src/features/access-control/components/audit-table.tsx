"use client";

/**
 * Audit entries, newest first, with undo where the server allows it. Used by
 * the audit log (every entry) and by a role's history (`role` set).
 *
 * 📍 src/features/access-control/components/audit-table.tsx
 */

import { ChevronRight, Undo2 } from "lucide-react";
import { useState } from "react";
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
import { useUndoEntry } from "../hooks/use-access-mutations";
import { useAudit, useCanEdit } from "../hooks/use-access-queries";
import { actorName, describeAudit } from "../lib/describe-audit";
import { relativeTime } from "../lib/labels";
import type { AuditEntry } from "../schemas/access.schema";
import { LoadingRows, Pager } from "./access-ui";
import { AuditEntrySheet } from "./audit-entry-sheet";

const PER_PAGE = 20;

export function AuditTable({
  role,
  user,
  action,
  emptyText = "No changes yet.",
}: {
  role?: string;
  user?: string;
  action?: string;
  emptyText?: string;
}) {
  const [pageIndex, setPageIndex] = useState(1);
  const audit = useAudit({ pageIndex, perPage: PER_PAGE, role, user, action });
  const canEdit = useCanEdit();
  const undo = useUndoEntry();
  const [undoing, setUndoing] = useState<AuditEntry | null>(null);
  const [open, setOpen] = useState<AuditEntry | null>(null);

  if (audit.isLoading) return <LoadingRows />;
  if (audit.isError)
    return (
      <QueryErrorState
        title="Couldn't load the audit log."
        error={audit.error}
        onRetry={() => audit.refetch()}
      />
    );
  const entries = audit.data?.data ?? [];
  if (entries.length === 0)
    return (
      <StateDisplay variant="no-results" title={emptyText} description="" />
    );

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>When</TableHead>
            <TableHead>Who</TableHead>
            <TableHead>What happened</TableHead>
            <TableHead className="w-28">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {entries.map((entry) => (
            <TableRow key={entry.id}>
              <TableCell className="whitespace-nowrap text-sm">
                <time dateTime={entry.created_at} title={entry.created_at}>
                  {relativeTime(entry.created_at)}
                </time>
              </TableCell>
              <TableCell>
                <p className="font-medium">{actorName(entry)}</p>
                {entry.actor && (
                  <p className="font-mono text-xs text-muted-foreground">
                    {entry.actor.muid}
                  </p>
                )}
              </TableCell>
              <TableCell>
                <p className="font-medium">{describeAudit(entry)}</p>
                {entry.reason && (
                  <p className="text-xs text-muted-foreground">
                    “{entry.reason}”
                  </p>
                )}
                {entry.undone_by && (
                  <p className="text-xs text-muted-foreground">Undone</p>
                )}
              </TableCell>
              <TableCell>
                <div className="flex justify-end gap-1">
                  {canEdit && entry.undoable && (
                    <Button
                      variant="plain"
                      size="sm"
                      onClick={() => setUndoing(entry)}
                      aria-label={`Undo: ${describeAudit(entry)}`}
                    >
                      <Undo2 className="size-4" aria-hidden /> Undo
                    </Button>
                  )}
                  <Button
                    variant="plain"
                    size="icon-sm"
                    onClick={() => setOpen(entry)}
                    aria-label={`Details: ${describeAudit(entry)}`}
                  >
                    <ChevronRight className="size-4" aria-hidden />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Pager
        pagination={audit.data?.pagination}
        pageIndex={pageIndex}
        onPage={setPageIndex}
      />

      <ConfirmDialog
        open={!!undoing}
        onOpenChange={(next) => !next && setUndoing(null)}
        variant="warning"
        title="Undo this change?"
        description={
          undoing
            ? `${describeAudit(undoing)}. Undoing puts back the state it changed, and is recorded as a change of its own.`
            : ""
        }
        confirmLabel="Undo"
        isPending={undo.isPending}
        onConfirm={() =>
          undoing &&
          undo.mutate(undoing.id, { onSettled: () => setUndoing(null) })
        }
      />
      <AuditEntrySheet entry={open} onClose={() => setOpen(null)} />
    </>
  );
}
