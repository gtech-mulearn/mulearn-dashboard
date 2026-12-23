"use client";

import {
  CheckCircle2,
  Clock,
  Edit3,
  History,
  MessageSquareText,
  PlusCircle,
  RefreshCw,
  Trash2,
  User,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useTaskHistory } from "../hooks/use-ig-tasks";
import {
  TASK_AUDIT_ACTION_LABELS,
  TASK_AUDIT_ACTION_TYPES,
  type TaskAuditActionType,
  type TaskHistoryItem,
} from "../schemas/ig-tasks.schema";

const ACTION_META: Record<
  string,
  {
    label: string;
    className: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  TASK_CREATE: {
    label: "Created",
    className: "text-brand-blue bg-brand-blue/10 border-brand-blue/20",
    icon: PlusCircle,
  },
  TASK_UPDATE: {
    label: "Updated",
    className: "text-foreground bg-muted border-border",
    icon: Edit3,
  },
  TASK_RESUBMIT: {
    label: "Resubmitted",
    className: "text-warning bg-warning/10 border-warning/20",
    icon: RefreshCw,
  },
  TASK_REVIEW: {
    label: "Reviewed",
    className: "text-success bg-success/10 border-success/20",
    icon: CheckCircle2,
  },
  TASK_DELETE: {
    label: "Deleted",
    className: "text-destructive bg-destructive/10 border-destructive/20",
    icon: Trash2,
  },
};

function formatSnapshotValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.length ? value.join(", ") : "[]";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function getChangedEntries(item: TaskHistoryItem): {
  key: string;
  before: unknown;
  after: unknown;
}[] {
  const oldData = item.old_data ?? {};
  const newData = item.new_data ?? {};
  const keys = Array.from(
    new Set([...Object.keys(oldData), ...Object.keys(newData)]),
  );
  return keys
    .filter(
      (key) => JSON.stringify(oldData[key]) !== JSON.stringify(newData[key]),
    )
    .map((key) => ({ key, before: oldData[key], after: newData[key] }));
}

function formatAuditTimestamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function HistoryTimelineItem({ item }: { item: TaskHistoryItem }) {
  const meta = ACTION_META[item.action_type] ?? {
    label: item.action_type,
    className: "text-muted-foreground bg-muted border-border",
    icon: History,
  };
  const Icon = meta.icon;
  const changes = getChangedEntries(item);
  const formattedDate = formatAuditTimestamp(item.created_at);

  return (
    <li className="relative pl-8 pb-6 last:pb-0">
      <span
        className="absolute left-[11px] top-6 bottom-0 w-px bg-border last:hidden"
        aria-hidden="true"
      />
      <span className="absolute left-0 top-1 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-background text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
      </span>

      <div className="rounded-lg border border-border bg-card p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="outline" className={`border ${meta.className}`}>
            {meta.label}
          </Badge>
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" />
            {formattedDate}
          </span>
        </div>

        {item.actor?.full_name && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <User className="h-3.5 w-3.5" />
            <span className="font-medium text-foreground">
              {item.actor.full_name}
            </span>
          </div>
        )}

        {item.remarks && (
          <div className="flex items-start gap-2 rounded-md border border-border/60 bg-muted/40 p-2.5 text-xs text-foreground">
            <MessageSquareText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <p className="whitespace-pre-wrap">{item.remarks}</p>
          </div>
        )}

        {changes.length > 0 && (
          <div className="space-y-1.5 border-t border-border/60 pt-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Changes
            </p>
            <dl className="space-y-1 text-xs">
              {changes.map(({ key, before, after }) => (
                <div
                  key={key}
                  className="grid grid-cols-[minmax(90px,auto)_1fr] gap-x-2"
                >
                  <dt className="font-medium text-muted-foreground capitalize">
                    {key.replace(/_/g, " ")}
                  </dt>
                  <dd className="min-w-0 break-words text-foreground">
                    {item.old_data && key in item.old_data ? (
                      <>
                        <span className="line-through text-muted-foreground">
                          {formatSnapshotValue(before)}
                        </span>
                        <span className="mx-1.5 text-muted-foreground">→</span>
                      </>
                    ) : null}
                    <span className="font-medium">
                      {formatSnapshotValue(after)}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </li>
  );
}

interface TaskHistoryDrawerProps {
  taskId: string | null;
  taskTitle?: string;
  taskHashtag?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TaskHistoryDrawer({
  taskId,
  taskTitle,
  taskHashtag,
  open,
  onOpenChange,
}: TaskHistoryDrawerProps) {
  const [actionType, setActionType] = useState<TaskAuditActionType | "all">(
    "all",
  );
  const [page, setPage] = useState(1);

  // Reset filter/page whenever the inspected task changes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset drawer state on task change
  useEffect(() => {
    setActionType("all");
    setPage(1);
  }, [taskId]);

  const { data, isLoading, isError, refetch } = useTaskHistory(
    open ? taskId : null,
    {
      action_type: actionType === "all" ? undefined : actionType,
      pageIndex: page,
      perPage: 20,
      sortBy: "-created_at",
    },
    { enabled: open && Boolean(taskId) },
  );

  const entries = data?.data ?? [];
  const totalPages = data?.totalPages ?? 1;

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setActionType("all");
          setPage(1);
        }
        onOpenChange(next);
      }}
    >
      <SheetContent className="w-full sm:max-w-lg flex flex-col overflow-hidden bg-background text-foreground border-l border-border">
        <SheetHeader className="border-b border-border pb-4">
          <SheetTitle className="flex items-center gap-2 text-lg">
            <History className="h-5 w-5 text-primary" />
            Task Audit History
          </SheetTitle>
          <SheetDescription className="text-sm text-muted-foreground">
            {taskTitle ? (
              <>
                <span className="font-medium text-foreground">{taskTitle}</span>
                {taskHashtag ? ` (${taskHashtag})` : ""}
              </>
            ) : (
              "Chronological history of task edits, resubmissions, reviews, and deletions."
            )}
          </SheetDescription>
        </SheetHeader>

        <div className="flex items-center justify-between gap-3 py-3 border-b border-border/60">
          <Select
            value={actionType}
            onValueChange={(val) => {
              setActionType(val as TaskAuditActionType | "all");
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[190px] bg-background border-border">
              <SelectValue placeholder="Filter by action" />
            </SelectTrigger>
            <SelectContent className="bg-card text-foreground border border-border">
              <SelectItem value="all">All Actions</SelectItem>
              {TASK_AUDIT_ACTION_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {TASK_AUDIT_ACTION_LABELS[type]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {data && (
            <span className="text-xs text-muted-foreground">
              {data.totalItems} {data.totalItems === 1 ? "entry" : "entries"}
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto py-4 pr-1">
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24 w-full rounded-lg" />
              ))}
            </div>
          ) : isError ? (
            <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-center space-y-2">
              <p className="text-sm font-medium text-destructive">
                Failed to load audit history.
              </p>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Retry
              </Button>
            </div>
          ) : entries.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center">
              <History className="mx-auto h-8 w-8 text-muted-foreground/60 mb-2" />
              <p className="text-sm font-medium text-foreground">
                No history entries found
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {actionType === "all"
                  ? "No audit logs have been recorded for this task yet."
                  : "Try selecting a different action filter."}
              </p>
            </div>
          ) : (
            <ol className="space-y-0">
              {entries.map((entry) => (
                <HistoryTimelineItem key={entry.id} item={entry} />
              ))}
            </ol>
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-border pt-3">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <span className="text-xs text-muted-foreground">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
