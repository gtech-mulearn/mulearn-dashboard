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
import { PageHeader } from "@/components/ui/page-header";
import { QueryErrorState } from "@/components/ui/query-error-state";
import { StateDisplay } from "@/components/ui/state-display";
import { useSubmissions } from "../hooks";
import { STATUS_LABELS, TYPE_INFO } from "../lib/labels";
import {
  SUBMISSION_STATUSES,
  SUBMISSION_TYPES,
  type SubmissionStatus,
  type SubmissionType,
} from "../schemas";
import { FilterSelect } from "./filter-select";
import { RankCard } from "./rank-card";
import { StatusBadge } from "./status-badge";

const PER_PAGE = 10;
export const LEAD_BASE = "/dashboard/campus/score";

const COLUMNS = [
  {
    column: "title",
    Label: "Title",
    isSortable: false,
    // The raw title: Table turns text like "Tree planting 5" into a date.
    wrap: (_: string, id: string, row: Data) => (
      <Link
        href={`${LEAD_BASE}/${id}`}
        className="font-medium text-foreground hover:underline"
      >
        {row.title}
      </Link>
    ),
  },
  {
    column: "submission_type",
    Label: "Type",
    isSortable: false,
    wrap: (type: string) => <>{TYPE_INFO[type as SubmissionType].label}</>,
  },
  {
    column: "status",
    Label: "Status",
    isSortable: false,
    wrap: (status: string) => (
      <StatusBadge status={status as SubmissionStatus} />
    ),
  },
  { column: "points", Label: "Points", isSortable: false },
  { column: "created_at", Label: "Created", isSortable: true },
  { column: "updated_at", Label: "Updated", isSortable: true },
];

export function SubmissionsView() {
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("");
  const [page, setPage] = useState(1);

  const query = useSubmissions({
    submission_type: type,
    status,
    search,
    sortBy,
    pageIndex: page,
    perPage: PER_PAGE,
  });
  const rows = query.data?.data ?? [];
  const pagination = query.data?.pagination;
  const isFiltered = !!(type || status || search);

  const handleSearch = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);
  const filterBy = (apply: (value: string) => void) => (value: string) => {
    apply(value);
    setPage(1);
  };

  const newButton = (
    <Button asChild>
      <Link href={`${LEAD_BASE}/new`}>
        <Plus className="size-4" /> New submission
      </Link>
    </Button>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campus Score"
        description="Record the work your campus has done and earn points for it."
        action={newButton}
      />
      <RankCard />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchBar
          onSearch={handleSearch}
          placeholder="Search by title"
          size="sm"
          showButton={false}
          className="sm:max-w-xs"
        />
        <FilterSelect
          label="Type"
          allLabel="All types"
          value={type}
          onChange={filterBy(setType)}
          options={SUBMISSION_TYPES.map((value) => ({
            value,
            label: TYPE_INFO[value].label,
          }))}
        />
        <FilterSelect
          label="Status"
          allLabel="All statuses"
          value={status}
          onChange={filterBy(setStatus)}
          options={SUBMISSION_STATUSES.map((value) => ({
            value,
            label: STATUS_LABELS[value],
          }))}
        />
      </div>

      {query.isError ? (
        <QueryErrorState
          title="Couldn't load your submissions"
          error={query.error}
          onRetry={() => query.refetch()}
        />
      ) : query.isSuccess && rows.length === 0 && !isFiltered ? (
        <StateDisplay
          variant="no-tasks"
          title="No submissions yet"
          description="Start with a learning circle, a Mument, an impact project or a volunteer task."
          action={newButton}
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
    </div>
  );
}
