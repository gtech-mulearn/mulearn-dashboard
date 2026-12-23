"use client";

import {
  CheckCircle,
  History,
  MessageSquareWarning,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Blank } from "@/components/dashboard/table/Blank";
import Pagination from "@/components/dashboard/table/pagination";
import Table, { type Data } from "@/components/dashboard/table/Table";
import TableTop from "@/components/dashboard/table/TableTop";
import THead from "@/components/dashboard/table/Thead";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { usePendingTasks } from "../../hooks";
import type { IgCluster } from "../../schemas/ig-tasks.schema";
import {
  TASK_VERIFICATION_SOURCE_LABELS,
  type TaskApprovalStatus,
  type TaskReviewAction,
  type TaskVerificationItem,
  type TaskVerificationSource,
} from "../../schemas/task-verification.schema";
import { TaskHistoryDrawer } from "../task-history-drawer";
import { TaskReviewDialog } from "./task-review-dialog";

const STATUS_COLORS: Record<TaskApprovalStatus, string> = {
  pending: "text-warning bg-warning/10 border-warning/20",
  approved: "text-success bg-success/10 border-success/20",
  rejected: "text-destructive bg-destructive/10 border-destructive/20",
  changes_requested: "text-warning bg-warning/10 border-warning/20",
};

const STATUS_LABELS: Record<TaskApprovalStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  changes_requested: "Changes requested",
};

// Sortable keys strictly match GET /api/v1/dashboard/task/pending/ backend support.
const COLUMN_ORDER = [
  { column: "title", Label: "Title", isSortable: true },
  { column: "hashtag", Label: "Hashtag", isSortable: false },
  { column: "ig_name", Label: "IG / Cluster", isSortable: false },
  { column: "karma", Label: "Karma", isSortable: false },
  { column: "requested_by_name", Label: "Submitter", isSortable: false },
  { column: "submitter_role", Label: "Source", isSortable: false },
  { column: "requestedAt", Label: "Submitted", isSortable: true },
  { column: "approval_status", Label: "Status", isSortable: false },
];

export function getSubmitterLabel(
  task: TaskVerificationItem,
  activeSource?: TaskVerificationSource,
): string {
  const rawSource = (task.source ?? task.submission_source)?.toLowerCase();
  if (rawSource && Object.hasOwn(TASK_VERIFICATION_SOURCE_LABELS, rawSource)) {
    return TASK_VERIFICATION_SOURCE_LABELS[rawSource as TaskVerificationSource];
  }
  if (activeSource) {
    return TASK_VERIFICATION_SOURCE_LABELS[activeSource];
  }
  if (task.company_name?.trim()) return "Company";
  return "Mentor";
}

function formatDateCell(value?: string | null): string {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleDateString();
}

export function TaskVerificationTable({
  status,
  source,
  cluster,
}: {
  status: TaskApprovalStatus;
  source?: TaskVerificationSource;
  cluster?: IgCluster;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [sort, setSort] = useState("");
  const [reviewState, setReviewState] = useState<{
    task: TaskVerificationItem;
    action: TaskReviewAction;
  } | null>(null);
  const [historyTask, setHistoryTask] = useState<TaskVerificationItem | null>(
    null,
  );

  // Reset pagination when outer filters change.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset page on filter change
  useEffect(() => {
    setPage(1);
  }, [status, source, cluster]);

  const { data, isLoading, isPlaceholderData } = usePendingTasks({
    approval_status: status,
    source,
    cluster,
    pageIndex: page,
    perPage,
    search: search.trim() || undefined,
    sortBy: sort || undefined,
  });

  const isTableLoading = isLoading || isPlaceholderData;
  const tasks = isTableLoading ? [] : (data?.tasks ?? []);
  const pagination = data?.totalPages
    ? { totalPages: data.totalPages, count: data.totalItems }
    : null;

  const handleSort = (column: string) => {
    if (sort === column) {
      setSort(`-${column}`);
    } else if (sort === `-${column}`) {
      setSort("");
    } else {
      setSort(column);
    }
  };

  const tableRows: Data[] = tasks.map((t) => {
    const companyName = t.company_name?.trim();
    const dataRow: Data = {
      id: t.id,
      title: t.title,
      hashtag: t.hashtag,
      ig_name: t.ig?.name || "—",
      karma: t.karma,
      requested_by_name: t.requested_by?.full_name || companyName || "—",
      submitter_role: getSubmitterLabel(t, source),
      requestedAt: formatDateCell(t.requested_at ?? t.created_at),
      approval_status: t.approval_status,
    };
    return dataRow;
  });

  const downloadCSV = () => {
    if (isTableLoading) return;
    const headers = [
      "Title",
      "Hashtag",
      "IG",
      "Cluster",
      "Karma",
      "Submitter",
      "Source",
      "Submitted",
      "Status",
      "Feedback",
    ];
    const csvRows = tasks.map((t) => {
      const companyName = t.company_name?.trim();
      return [
        t.title,
        t.hashtag,
        t.ig?.name || "—",
        t.ig?.category || "—",
        t.karma,
        t.requested_by?.full_name || companyName || "—",
        getSubmitterLabel(t, source),
        formatDateCell(t.requested_at ?? t.created_at),
        t.approval_status,
        t.rejection_reason || "",
      ];
    });
    const csv = [headers, ...csvRows]
      .map((row) =>
        row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","),
      )
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `task-verification-${status}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-4">
        <TableTop
          onSearchText={(text) => {
            setSearch(text);
            setPage(1);
          }}
          onPerPageNumber={(n) => {
            setPerPage(n);
            setPage(1);
          }}
          CSV={`task-verification-${status}.csv`}
          onCsvDownload={downloadCSV}
          isCsvDownloading={isTableLoading}
          perPage={perPage}
          perPageOptions={[10, 25, 50, 100]}
          searchPlaceholder="Search by Name, Title, Hashtag or IG..."
          searchSize="sm"
          searchPosition="right"
          searchInputClassName="pl-8 bg-background border-border text-foreground focus-visible:ring-ring"
        />

        <Table
          rows={tableRows}
          isLoading={isTableLoading}
          page={page}
          perPage={perPage}
          columnOrder={COLUMN_ORDER}
          id={["id"]}
          customActionRender={(row) => {
            const item = tasks.find((t) => t.id === String(row.id));
            if (!item) return null;
            const isPending = item.approval_status === "pending";
            return (
              <div className="flex items-center gap-1 justify-center">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-success hover:bg-success/10"
                      onClick={() =>
                        setReviewState({ task: item, action: "approve" })
                      }
                      disabled={!isPending || isTableLoading}
                      aria-label="Approve task"
                    >
                      <CheckCircle className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent className="bg-card text-foreground border border-border">
                    {isPending
                      ? "Approve Task"
                      : `Already reviewed: ${item.approval_status}`}
                  </TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-warning hover:bg-warning/10"
                      onClick={() =>
                        setReviewState({
                          task: item,
                          action: "request_changes",
                        })
                      }
                      disabled={!isPending || isTableLoading}
                      aria-label="Request changes"
                    >
                      <MessageSquareWarning className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent className="bg-card text-foreground border border-border">
                    Request Changes
                  </TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:bg-destructive/10"
                      onClick={() =>
                        setReviewState({ task: item, action: "reject" })
                      }
                      disabled={!isPending || isTableLoading}
                      aria-label="Reject task"
                    >
                      <XCircle className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent className="bg-card text-foreground border border-border">
                    Reject Task
                  </TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-foreground"
                      onClick={() => setHistoryTask(item)}
                      aria-label="View audit history"
                    >
                      <History className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent className="bg-card text-foreground border border-border">
                    Audit History
                  </TooltipContent>
                </Tooltip>
              </div>
            );
          }}
          customCellRender={(column, row) => {
            const item = tasks.find((t) => t.id === String(row.id));
            if (!item) return null;
            if (column === "ig_name") {
              if (!item.ig?.name) {
                return <span className="text-muted-foreground">—</span>;
              }
              return (
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium text-foreground">
                    {item.ig.name}
                  </span>
                  <div className="flex items-center gap-1">
                    {item.ig.code && (
                      <span className="text-[11px] font-mono text-muted-foreground">
                        {item.ig.code}
                      </span>
                    )}
                    {item.ig.category && (
                      <Badge
                        variant="secondary"
                        className="px-1.5 py-0 text-[10px] capitalize"
                      >
                        {item.ig.category}
                      </Badge>
                    )}
                  </div>
                </div>
              );
            }
            if (column === "approval_status") {
              return (
                <div className="flex flex-col gap-1">
                  <Badge
                    variant="outline"
                    className={`w-fit px-2 py-0.5 font-medium border ${STATUS_COLORS[item.approval_status]}`}
                  >
                    {STATUS_LABELS[item.approval_status]}
                  </Badge>
                  {item.rejection_reason && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <p className="max-w-[160px] cursor-help truncate text-xs text-muted-foreground">
                          {item.rejection_reason}
                        </p>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-xs bg-card text-foreground border border-border">
                        <p className="text-xs whitespace-pre-wrap">
                          {item.rejection_reason}
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  )}
                </div>
              );
            }
            return null;
          }}
        >
          <THead
            columnOrder={COLUMN_ORDER}
            onIconClick={handleSort}
            action={true}
          />
          <div>
            {!isTableLoading && pagination && (
              <Pagination
                currentPage={page}
                totalPages={pagination.totalPages}
                handleNextClick={() =>
                  setPage((p) => Math.min(p + 1, pagination.totalPages))
                }
                handlePreviousClick={() => setPage((p) => Math.max(p - 1, 1))}
                perPage={perPage}
                totalCount={pagination.count ?? 0}
              />
            )}
          </div>
          <Blank />
        </Table>

        {reviewState && (
          <TaskReviewDialog
            open={!!reviewState}
            onOpenChange={(open) => !open && setReviewState(null)}
            task={reviewState.task}
            action={reviewState.action}
          />
        )}

        <TaskHistoryDrawer
          taskId={historyTask?.id ?? null}
          taskTitle={historyTask?.title}
          taskHashtag={historyTask?.hashtag}
          open={!!historyTask}
          onOpenChange={(open) => !open && setHistoryTask(null)}
        />
      </div>
    </TooltipProvider>
  );
}
