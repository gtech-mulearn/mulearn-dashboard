"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";
import Pagination from "@/components/dashboard/table/pagination";
import { SearchBar } from "@/components/dashboard/table/SearchBar";
import { nextSortState } from "@/components/dashboard/table/sort-cycle";
import Table, { type Data } from "@/components/dashboard/table/Table";
import THead from "@/components/dashboard/table/Thead";
import { Button } from "@/components/ui/button";
import { QueryErrorState } from "@/components/ui/query-error-state";
import { StateDisplay } from "@/components/ui/state-display";
import { useCvpTasks } from "../hooks";
import { formatDate } from "../lib/format";
import { CVP_STATUS_LABELS } from "../lib/labels";
import { CVP_TASK_STATUSES, type CvpTaskStatus } from "../schemas";
import { CvpTaskDialog } from "./cvp-task-dialog";
import { FilterSelect } from "./filter-select";
import { REVIEW_BASE, ReviewHeader } from "./review-nav";
import { CvpStatusBadge } from "./status-badge";

const PER_PAGE = 10;

const COLUMNS = [
  {
    column: "title",
    Label: "Title",
    isSortable: false,
    // The raw title: Table turns text like "Tree planting 5" into a date.
    wrap: (_: string, id: string, row: Data) => (
      <Link
        href={`${REVIEW_BASE}/cvp-tasks/${id}`}
        className="font-medium text-foreground hover:underline"
      >
        {row.title}
      </Link>
    ),
  },
  {
    column: "status",
    Label: "Status",
    isSortable: false,
    wrap: (status: string) => (
      <CvpStatusBadge status={status as CvpTaskStatus} />
    ),
  },
  { column: "start_date", Label: "Starts", isSortable: true },
  { column: "end_date", Label: "Ends", isSortable: true },
  { column: "submission_count", Label: "Submissions", isSortable: false },
  {
    column: "approved_campus_count",
    Label: "Campuses approved",
    isSortable: false,
  },
];

export function CvpTasksView({ isAdmin }: { isAdmin: boolean }) {
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);

  const query = useCvpTasks({
    status,
    search,
    sortBy,
    pageIndex: page,
    perPage: PER_PAGE,
  });
  const pagination = query.data?.pagination;

  const handleSearch = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);

  const rows = (query.data?.data ?? []).map((task) => ({
    id: task.id,
    title: task.title,
    status: task.status,
    start_date: formatDate(task.start_date),
    end_date: formatDate(task.end_date),
    submission_count: task.submission_count,
    approved_campus_count: task.approved_campus_count,
  }));

  const newButton = (
    <Button onClick={() => setCreating(true)}>
      <Plus className="size-4" /> New task
    </Button>
  );

  return (
    <div className="space-y-6">
      <ReviewHeader isAdmin={isAdmin} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchBar
          onSearch={handleSearch}
          placeholder="Search by title"
          size="sm"
          showButton={false}
          className="sm:max-w-xs"
        />
        <FilterSelect
          label="Status"
          allLabel="All statuses"
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
          options={CVP_TASK_STATUSES.map((value) => ({
            value,
            label: CVP_STATUS_LABELS[value],
          }))}
        />
        <div className="sm:ml-auto">{newButton}</div>
      </div>

      {query.isError ? (
        <QueryErrorState
          title="Couldn't load the volunteer tasks"
          error={query.error}
          onRetry={() => query.refetch()}
        />
      ) : query.isSuccess && rows.length === 0 && !status && !search ? (
        <StateDisplay
          variant="no-tasks"
          title="No volunteer tasks yet"
          description="Create one and set it active to open it to every campus."
        />
      ) : (
        <Table
          rows={rows}
          isLoading={query.isLoading}
          page={page}
          perPage={PER_PAGE}
          columnOrder={COLUMNS}
        >
          <THead
            columnOrder={COLUMNS}
            onIconClick={(column) => {
              setSortBy((current) => nextSortState(current, column));
              setPage(1);
            }}
            action={false}
          />
          {pagination && (
            <Pagination
              currentPage={page}
              totalPages={pagination.totalPages}
              perPage={PER_PAGE}
              totalCount={pagination.count}
              disabled={query.isPlaceholderData}
              handlePreviousClick={() => setPage((p) => p - 1)}
              handleNextClick={() => setPage((p) => p + 1)}
            />
          )}
        </Table>
      )}

      {creating && <CvpTaskDialog onClose={() => setCreating(false)} />}
    </div>
  );
}
