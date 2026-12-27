"use client";

/**
 * One audit entry in full: who, what, the state before and after.
 *
 * 📍 src/features/access-control/components/audit-entry-sheet.tsx
 */

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { actorName, describeAudit } from "../lib/describe-audit";
import { relativeTime } from "../lib/labels";
import type { AuditEntry } from "../schemas/access.schema";

function State({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <pre className="max-h-64 overflow-auto rounded-lg bg-muted p-3 font-mono text-xs">
        {value === null || value === undefined
          ? "—"
          : JSON.stringify(value, null, 2)}
      </pre>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

export function AuditEntrySheet({
  entry,
  onClose,
}: {
  entry: AuditEntry | null;
  onClose: () => void;
}) {
  return (
    <Sheet open={!!entry} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        {entry && (
          <>
            <SheetHeader>
              <SheetTitle>{describeAudit(entry)}</SheetTitle>
              <SheetDescription>
                {actorName(entry)} · {relativeTime(entry.created_at)}
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-4 px-4 pb-6">
              <dl className="space-y-2">
                <Row label="Action" value={entry.action} />
                <Row label="When" value={entry.created_at} />
                <Row label="Role" value={entry.role?.title ?? "—"} />
                <Row label="Person" value={entry.user?.full_name ?? "—"} />
                <Row label="Reason" value={entry.reason ?? "—"} />
                <Row label="Undoes" value={entry.undoes ?? "—"} />
                <Row label="Undone by" value={entry.undone_by ?? "—"} />
                <Row label="Entry" value={entry.id} />
              </dl>
              <State label="Before" value={entry.before} />
              <State label="After" value={entry.after} />
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
