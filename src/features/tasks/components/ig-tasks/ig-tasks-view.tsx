"use client";

import { AlertCircle, Edit2, Eye, History, Plus, Trash2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Blank } from "@/components/dashboard/table/Blank";
import Pagination from "@/components/dashboard/table/pagination";
import Table, { type Data } from "@/components/dashboard/table/Table";
import TableTop from "@/components/dashboard/table/TableTop";
import THead from "@/components/dashboard/table/Thead";
import { TaskDetailDialog } from "@/components/task-detail-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatShortDate } from "@/lib/datetime";
import {
  useDeleteIgTask,
  useIgTasks,
  useLeadInterestGroups,
} from "../../hooks/use-ig-tasks";
import type { IgTaskItem } from "../../schemas/ig-tasks.schema";
import type { TaskApprovalStatus } from "../../schemas/task-verification.schema";
import { TaskHistoryDrawer } from "../task-history-drawer";
import { IgTaskFormDialog } from "./ig-task-form-dialog";

const STATUS_BADGE_STYLES: Record<TaskApprovalStatus, string> = {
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

// Sortable keys strictly match GET /api/v1/dashboard/ig/tasks/ backend support.
const COLUMN_ORDER = [
  { column: "title", Label: "Title", isSortable: true },
  { column: "hashtag", Label: "Hashtag", isSortable: true },
  { column: "ig", Label: "Interest Group", isSortable: true },
  { column: "type", Label: "Type", isSortable: true },
  { column: "karma", Label: "Karma", isSortable: true },
  { column: "approval_status", Label: "Status", isSortable: true },
  { column: "updated_at", Label: "Updated", isSortable: true },
];

type TabStatus = "all" | TaskApprovalStatus;

export function IgTasksView() {
  const searchParams = useSearchParams();
  const initialIgId = searchParams.get("ig_id") ?? "all";

  const [statusTab, setStatusTab] = useState<TabStatus>("all");
  const [igFilter, setIgFilter] = useState<string>(initialIgId);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [sort, setSort] = useState("-created_at");

  const [createOpen, setCreateOpen] = useState(false);
  const [editTask, setEditTask] = useState<IgTaskItem | null>(null);
  const [viewTask, setViewTask] = useState<IgTaskItem | null>(null);
  const [historyTask, setHistoryTask] = useState<IgTaskItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<IgTaskItem | null>(null);

  const { data: leadIgsData, isLoading: igsLoading } = useLeadInterestGroups({
    perPage: 100,
    sortBy: "name",
  });
  const leadIgs = leadIgsData?.data ?? [];
  const hasNoLeadIgs = !igsLoading && leadIgs.length === 0;

  const { data, isLoading } = useIgTasks({
    approval_status: statusTab === "all" ? undefined : statusTab,
    ig_id: igFilter === "all" ? undefined : igFilter,
    pageIndex: page,
    perPage,
    search: search.trim() || undefined,
    sortBy: sort || undefined,
  });

  const { mutateAsync: deleteTask, isPending: isDeleting } = useDeleteIgTask();

  // Sync URL query param if navigated from a specific IG detail page.
  useEffect(() => {
    const fromUrl = searchParams.get("ig_id");
    if (fromUrl) {
      setIgFilter(fromUrl);
      setPage(1);
    }
  }, [searchParams]);

  const tasks = data?.data ?? [];
  const totalPages = data?.totalPages ?? 1;
  const totalItems = data?.totalItems ?? 0;

  const handleSort = (column: string) => {
    if (sort === column) {
      setSort(`-${column}`);
    } else if (sort === `-${column}`) {
      setSort("");
    } else {
      setSort(column);
    }
    setPage(1);
  };

  const tableRows: Data[] = tasks.map((t) => ({
    id: t.id,
    title: t.title,
    hashtag: t.hashtag,
    ig: t.ig ?? "—",
    type: t.type ?? "—",
    karma: t.karma ?? 0,
    approval_status: t.approval_status,
    updated_at: formatShortDate(t.updated_at ?? t.created_at),
  }));

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    await deleteTask(deleteTarget.id);
    setDeleteTarget(null);
  }

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              IG Tasks
            </h1>
            <p className="text-sm text-muted-foreground">
              Create, revise, and track verification status for tasks in your
              Interest Groups.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {leadIgs.length > 1 && (
              <Select
                value={igFilter}
                onValueChange={(val) => {
                  setIgFilter(val);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-[210px] bg-background border-border">
                  <SelectValue placeholder="All Interest Groups" />
                </SelectTrigger>
                <SelectContent className="bg-card text-foreground border border-border">
                  <SelectItem value="all">All My IGs</SelectItem>
                  {leadIgs.map((ig) => (
                    <SelectItem key={ig.id} value={ig.id}>
                      {ig.name} ({ig.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <Button onClick={() => setCreateOpen(true)} disabled={hasNoLeadIgs}>
              <Plus className="mr-2 h-4 w-4" />
              Create Task
            </Button>
          </div>
        </div>

        {hasNoLeadIgs && (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>No assigned Interest Groups</AlertTitle>
            <AlertDescription>
              You don&apos;t currently hold an active IG Lead role for any
              Interest Group. Contact an administrator if you should have
              access.
            </AlertDescription>
          </Alert>
        )}

        <Tabs
          value={statusTab}
          onValueChange={(val) => {
            setStatusTab(val as TabStatus);
            setPage(1);
          }}
        >
          <TabsList className="bg-muted border border-border/60 flex-wrap h-auto">
            <TabsTrigger
              value="all"
              className="data-[state=active]:bg-background"
            >
              All
            </TabsTrigger>
            <TabsTrigger
              value="pending"
              className="data-[state=active]:bg-background"
            >
              Pending
            </TabsTrigger>
            <TabsTrigger
              value="changes_requested"
              className="data-[state=active]:bg-background"
            >
              Changes requested
            </TabsTrigger>
            <TabsTrigger
              value="approved"
              className="data-[state=active]:bg-background"
            >
              Approved
            </TabsTrigger>
            <TabsTrigger
              value="rejected"
              className="data-[state=active]:bg-background"
            >
              Rejected
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="space-y-4">
          <TableTop
            CSV=""
            onSearchText={(text) => {
              setSearch(text);
              setPage(1);
            }}
            onPerPageNumber={(n) => {
              setPerPage(n);
              setPage(1);
            }}
            perPage={perPage}
            perPageOptions={[10, 25, 50]}
            searchPlaceholder="Search by title, hashtag, IG or status…"
            searchSize="sm"
            searchPosition="right"
            searchInputClassName="pl-8 bg-background border-border text-foreground focus-visible:ring-ring"
          />

          <Table
            rows={tableRows}
            isLoading={isLoading}
            page={page}
            perPage={perPage}
            columnOrder={COLUMN_ORDER}
            id={["id"]}
            customCellRender={(column, row) => {
              const item = tasks.find((t) => t.id === String(row.id));
              if (!item) return null;
              if (column === "approval_status") {
                return (
                  <div className="flex flex-col gap-1">
                    <Badge
                      variant="outline"
                      className={`w-fit border px-2 py-0.5 font-medium ${STATUS_BADGE_STYLES[item.approval_status]}`}
                    >
                      {STATUS_LABELS[item.approval_status]}
                    </Badge>
                    {item.rejection_reason && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <p className="max-w-[180px] cursor-help truncate text-xs text-destructive">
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
            customActionRender={(row) => {
              const item = tasks.find((t) => t.id === String(row.id));
              if (!item) return null;
              const isApproved = item.approval_status === "approved";

              return (
                <div className="flex items-center justify-center gap-1">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        onClick={() => setViewTask(item)}
                        aria-label="View task details"
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent className="bg-card text-foreground border border-border">
                      View Details
                    </TooltipContent>
                  </Tooltip>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        onClick={() => setEditTask(item)}
                        aria-label="Edit and resubmit task"
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent className="bg-card text-foreground border border-border">
                      Edit &amp; Resubmit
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

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:bg-destructive/10"
                          onClick={() => setDeleteTarget(item)}
                          disabled={isApproved}
                          aria-label="Delete task"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent className="bg-card text-foreground border border-border">
                      {isApproved
                        ? "Approved tasks cannot be deleted by IG Leads"
                        : "Soft-delete task"}
                    </TooltipContent>
                  </Tooltip>
                </div>
              );
            }}
          >
            <THead
              columnOrder={COLUMN_ORDER}
              onIconClick={handleSort}
              action={true}
            />
            <div>
              {!isLoading && totalItems > 0 && (
                <Pagination
                  currentPage={page}
                  totalPages={totalPages}
                  handleNextClick={() =>
                    setPage((p) => Math.min(p + 1, totalPages))
                  }
                  handlePreviousClick={() => setPage((p) => Math.max(p - 1, 1))}
                  perPage={perPage}
                  totalCount={totalItems}
                />
              )}
            </div>
            <Blank />
          </Table>
        </div>

        <IgTaskFormDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          defaultIgId={igFilter === "all" ? undefined : igFilter}
        />

        {editTask && (
          <IgTaskFormDialog
            open={Boolean(editTask)}
            onOpenChange={(open) => !open && setEditTask(null)}
            task={editTask}
          />
        )}

        <TaskDetailDialog
          open={Boolean(viewTask)}
          onClose={() => setViewTask(null)}
          task={
            viewTask
              ? {
                  title: viewTask.title,
                  hashtag: viewTask.hashtag,
                  approval_status: viewTask.approval_status,
                  karma: viewTask.karma ?? 0,
                  type: viewTask.type,
                  bonus_karma: viewTask.bonus_karma,
                  usage_count: viewTask.usage_count,
                  description: viewTask.description,
                  skills: viewTask.skills?.map((s) => ({
                    id: s.id,
                    name: s.name,
                  })),
                  rejection_reason: viewTask.rejection_reason,
                  requested_by_name: viewTask.requested_by,
                  requested_at: viewTask.requested_at,
                }
              : null
          }
          description="Details and verification status for this IG task."
        />

        <TaskHistoryDrawer
          taskId={historyTask?.id ?? null}
          taskTitle={historyTask?.title}
          taskHashtag={historyTask?.hashtag}
          open={Boolean(historyTask)}
          onOpenChange={(open) => !open && setHistoryTask(null)}
        />

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          onOpenChange={(open) => !open && setDeleteTarget(null)}
          title="Delete this task?"
          description={`"${deleteTarget?.title ?? ""}" will be deactivated and archived (soft-deleted). Its audit history will remain preserved.`}
          confirmLabel="Delete Task"
          isPending={isDeleting}
          onConfirm={handleConfirmDelete}
        />
      </div>
    </TooltipProvider>
  );
}
