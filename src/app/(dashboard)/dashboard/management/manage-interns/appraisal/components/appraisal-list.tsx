"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Blank } from "@/components/dashboard/table/Blank";
import Pagination from "@/components/dashboard/table/pagination";
import Table, { type Data } from "@/components/dashboard/table/Table";
import THead from "@/components/dashboard/table/Thead";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { QueryErrorState } from "@/components/ui/query-error-state";
import {
  type TAppraisalTask,
  type TBulkApproveResponse,
  TeamBadge,
  TeamFilterSelect,
  useAppraisalQueue,
  useBulkApproveTasks,
  useIsAppraiser,
  useIsInternAdmin,
} from "@/features/intern";
import { useDebounce } from "@/hooks/use-debounce";
import { AppraisalFlags } from "./appraisal-flags";
import { AppraiseDialog } from "./appraise-dialog";
import { PeriodFilter, type TPeriod } from "./period-filter";

const PER_PAGE = 20;
const BULK_MAX = 100;
const SORTABLE: Record<string, string> = {
  title: "title",
  submitted: "submitted_at",
};

const toTask = (row: Data) => row as unknown as TAppraisalTask;
/** The server skips flagged tasks, so they can't be selected either. */
const canBulkApprove = (task: TAppraisalTask) =>
  task.can_appraise && task.flags.length === 0;

export function AppraisalList({ status }: { status: "PENDING" | "APPROVED" }) {
  const isQueue = status === "PENDING";
  const isAppraiser = useIsAppraiser();
  const isAdmin = useIsInternAdmin();
  const showSelect = isQueue && isAppraiser;

  const [searchText, setSearchText] = useState("");
  const search = useDebounce(searchText.trim(), 400);
  const [teamId, setTeamId] = useState("ALL");
  const [period, setPeriod] = useState<TPeriod>({});
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{ by: string; order: "asc" | "desc" }>();
  /** Titles by task id, so skipped tasks from other pages can be named. */
  const [selected, setSelected] = useState<Map<string, string>>(new Map());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [skipped, setSkipped] = useState<
    (TBulkApproveResponse["skipped"][number] & { title: string })[]
  >([]);
  const [openTask, setOpenTask] = useState<TAppraisalTask | null>(null);

  const { data, isLoading, isError, error, refetch, isPlaceholderData } =
    useAppraisalQueue({
      status,
      page,
      perPage: PER_PAGE,
      search: search || undefined,
      team_id: teamId === "ALL" ? undefined : teamId,
      ...period,
      sortBy: sort?.by,
      sortOrder: sort?.order,
    });
  const bulkMutation = useBulkApproveTasks();
  /** Rows on screen may not match the filters yet, so they can't be selected. */
  const isStaleRows = isPlaceholderData || searchText.trim() !== search;

  const tasks = data?.data ?? [];
  const totalPages = data?.pagination.totalPages ?? 1;
  const selectable = tasks.filter(canBulkApprove);
  const isPageSelected =
    selectable.length > 0 && selectable.every((t) => selected.has(t.id));

  const resetView = () => {
    setPage(1);
    setSelected(new Map());
  };

  const setSelection = (items: TAppraisalTask[], checked: boolean) => {
    const next = new Map(selected);
    for (const task of items) {
      if (checked) next.set(task.id, task.title);
      else next.delete(task.id);
    }
    if (next.size > BULK_MAX) {
      toast.error(`You can approve at most ${BULK_MAX} tasks at once.`);
      return;
    }
    setSelected(next);
  };

  const handleSort = (column: string) => {
    const by = SORTABLE[column];
    if (!by) return;
    setSort((prev) => ({
      by,
      order: prev?.by === by && prev.order === "asc" ? "desc" : "asc",
    }));
    setPage(1);
  };

  const handleBulkApprove = () => {
    bulkMutation.mutate([...selected.keys()], {
      onSuccess: (result) => {
        if (result.approved.length > 0) {
          const karma = result.approved.reduce((sum, t) => sum + t.karma, 0);
          toast.success(
            `${result.approved.length} approved, ${karma} karma credited.`,
          );
        }
        setSkipped(
          result.skipped.map((item) => ({
            ...item,
            title: selected.get(item.task_id) ?? item.task_id,
          })),
        );
        setSelected(new Map());
        setPage(1);
      },
      onSettled: () => setConfirmOpen(false),
    });
  };

  const columnOrder = [
    ...(showSelect
      ? [
          {
            column: "select",
            Label: "",
            isSortable: false,
            wrap: (_: string, _id: string, row: Data) => {
              const task = toTask(row);
              return (
                <Checkbox
                  aria-label={`Select ${task.title}`}
                  checked={selected.has(task.id)}
                  disabled={isStaleRows || !canBulkApprove(task)}
                  onCheckedChange={(c) => setSelection([task], c === true)}
                />
              );
            },
          },
        ]
      : []),
    {
      column: "title",
      Label: "Task",
      isSortable: true,
      wrap: (_: string, _id: string, row: Data) => {
        const task = toTask(row);
        return (
          <div className="min-w-44 space-y-1">
            <p className="text-sm font-semibold">{task.title}</p>
            <AppraisalFlags task={task} />
          </div>
        );
      },
    },
    {
      column: "person",
      Label: "Intern",
      isSortable: false,
      wrap: (_: string, _id: string, row: Data) => {
        const { intern } = toTask(row);
        return (
          <div>
            <p className="text-sm font-semibold">
              {intern?.full_name ?? "Former intern"}
            </p>
            <p className="text-xs text-muted-foreground">{intern?.muid}</p>
          </div>
        );
      },
    },
    {
      column: "team_name",
      Label: "Team",
      isSortable: false,
      wrap: (_: string, _id: string, row: Data) => (
        <TeamBadge team={toTask(row).team} />
      ),
    },
    {
      column: "lead",
      Label: "Verified by",
      isSortable: false,
      wrap: (_: string, _id: string, row: Data) => (
        <span className="text-xs">
          {toTask(row).verified_by?.full_name ?? "—"}
        </span>
      ),
    },
    {
      column: "submitted",
      Label: "Submitted",
      isSortable: true,
      wrap: (_: string, _id: string, row: Data) => {
        const task = toTask(row);
        return (
          <div className="whitespace-nowrap text-xs">
            <p>
              {task.submitted_at
                ? new Date(task.submitted_at).toLocaleDateString()
                : "—"}
            </p>
            {task.days_waiting !== null && (
              <p className="text-muted-foreground">
                {task.days_waiting} {task.days_waiting === 1 ? "day" : "days"}{" "}
                waiting
              </p>
            )}
          </div>
        );
      },
    },
    {
      column: "karma",
      Label: "Karma",
      isSortable: false,
      wrap: (_: string, _id: string, row: Data) => {
        const task = toTask(row);
        return (
          <span className="whitespace-nowrap text-sm font-semibold tabular-nums">
            {isQueue
              ? `~${task.pending_karma ?? 0}`
              : (task.appraisal?.karma ?? task.karma_awarded ?? 0)}
          </span>
        );
      },
    },
  ];

  return (
    <div className="space-y-4 pt-2">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/50" />
          <Input
            aria-label="Search tasks"
            placeholder="Search task, intern, MUID or team..."
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
              resetView();
            }}
            className="pl-10"
          />
        </div>
        {/* Appraisers can't load the team list, so it isn't mounted for them. */}
        {isAdmin && (
          <TeamFilterSelect
            value={teamId}
            onChange={(v) => {
              setTeamId(v);
              resetView();
            }}
          />
        )}
        <PeriodFilter
          value={period}
          onChange={(v) => {
            setPeriod(v);
            resetView();
          }}
          showWeek
        />
      </div>

      {showSelect && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={isStaleRows || selectable.length === 0}
            onClick={() => setSelection(selectable, !isPageSelected)}
          >
            {isPageSelected ? "Unselect page" : "Select page"}
          </Button>
          <Button
            size="sm"
            disabled={selected.size === 0}
            onClick={() => setConfirmOpen(true)}
          >
            Approve {selected.size || ""} as Good
          </Button>
          <p className="text-xs text-muted-foreground">
            Flagged tasks need to be opened one by one.
          </p>
        </div>
      )}

      {skipped.length > 0 && (
        <div className="space-y-2 rounded-xl border border-warning/30 bg-warning/5 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold">
              {skipped.length}{" "}
              {skipped.length === 1 ? "task was" : "tasks were"} skipped
            </p>
            <Button variant="ghost" size="sm" onClick={() => setSkipped([])}>
              Dismiss
            </Button>
          </div>
          <ul className="space-y-1 text-xs">
            {skipped.map((item) => (
              <li key={item.task_id}>
                <span className="font-semibold">{item.title}:</span>{" "}
                {item.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {isError && !data ? (
        <QueryErrorState
          title="Could not load the tasks."
          error={error}
          onRetry={() => (page === 1 ? refetch() : setPage(1))}
        />
      ) : (
        <Table
          rows={tasks as unknown as Data[]}
          isLoading={isLoading}
          page={page}
          perPage={PER_PAGE}
          columnOrder={columnOrder}
          id={["id"]}
          customActionRender={(row) => {
            const task = toTask(row);
            return (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setOpenTask(task)}
              >
                {isQueue && task.can_appraise ? "Appraise" : "View"}
              </Button>
            );
          }}
        >
          <THead columnOrder={columnOrder} onIconClick={handleSort} action />
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            perPage={PER_PAGE}
            totalCount={data?.pagination.count}
            disabled={isPlaceholderData}
            handlePreviousClick={() => setPage((p) => p - 1)}
            handleNextClick={() => setPage((p) => p + 1)}
          />
          <Blank />
        </Table>
      )}

      <AppraiseDialog task={openTask} onClose={() => setOpenTask(null)} />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        variant="success"
        title={`Approve ${selected.size} ${selected.size === 1 ? "task" : "tasks"}?`}
        description="Each one is rated Good and its karma is credited. Any that changed since you selected them are skipped."
        confirmLabel="Approve"
        isPending={bulkMutation.isPending}
        onConfirm={handleBulkApprove}
      />
    </div>
  );
}
