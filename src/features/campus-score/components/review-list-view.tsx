"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import Pagination from "@/components/dashboard/table/pagination";
import { SearchBar } from "@/components/dashboard/table/SearchBar";
import { nextSortState } from "@/components/dashboard/table/sort-cycle";
import Table, { type Data } from "@/components/dashboard/table/Table";
import THead from "@/components/dashboard/table/Thead";
import { Badge } from "@/components/ui/badge";
import { QueryErrorState } from "@/components/ui/query-error-state";
import { StateDisplay } from "@/components/ui/state-display";
import { useReviews } from "../hooks";
import { formatDateTime } from "../lib/format";
import { STATUS_LABELS, TYPE_INFO } from "../lib/labels";
import {
  SUBMISSION_STATUSES,
  SUBMISSION_TYPES,
  type SubmissionStatus,
} from "../schemas";
import { DateRange } from "./date-range";
import { FilterSelect } from "./filter-select";
import { useIgOptions } from "./form-fields";
import { REVIEW_BASE, ReviewHeader } from "./review-nav";
import { StatusBadge } from "./status-badge";

const PER_PAGE = 10;

const COLUMNS = [
  {
    column: "title",
    Label: "Title",
    isSortable: false,
    // The raw title: Table turns text like "Tree planting 5" into a date.
    wrap: (_: string, id: string, row: Data) => (
      <Link
        href={`${REVIEW_BASE}/${id}`}
        className="font-medium text-foreground hover:underline"
      >
        {row.title}
      </Link>
    ),
  },
  {
    column: "campus",
    Label: "Campus",
    isSortable: false,
    wrap: (_: string, _id: string, row: Data) => <>{row.campus}</>,
  },
  { column: "type", Label: "Type", isSortable: false },
  {
    column: "status",
    Label: "Status",
    isSortable: false,
    wrap: (status: string, _id: string, row: Data) => (
      <div className="flex flex-wrap gap-1.5">
        <StatusBadge status={status as SubmissionStatus} />
        {!row.can_review && <Badge variant="outline">Your campus</Badge>}
      </div>
    ),
  },
  { column: "lead", Label: "Submitted by", isSortable: false },
  {
    column: "submitted_at",
    Label: "Submitted",
    isSortable: true,
    wrap: (date: string) => <span className="whitespace-nowrap">{date}</span>,
  },
];

export function ReviewListView({ isAdmin }: { isAdmin: boolean }) {
  const [filters, setFilters] = useState({
    status: "",
    submission_type: "",
    ig_id: "",
    date_from: "",
    date_to: "",
    search: "",
  });
  const [sortBy, setSortBy] = useState("");
  const [page, setPage] = useState(1);
  const igs = useIgOptions();

  const setFilter = (key: keyof typeof filters) => (value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };
  const handleSearch = useCallback((search: string) => {
    setFilters((current) => ({ ...current, search }));
    setPage(1);
  }, []);

  const query = useReviews({
    ...filters,
    sortBy,
    pageIndex: page,
    perPage: PER_PAGE,
  });
  const pagination = query.data?.pagination;
  const isFiltered = Object.values(filters).some(Boolean);

  const rows = (query.data?.data ?? []).map((item) => ({
    id: item.id,
    title: item.title,
    campus: item.campus.title,
    type: TYPE_INFO[item.submission_type].label,
    status: item.status,
    can_review: item.can_review,
    lead: item.created_by?.full_name ?? "—",
    submitted_at: formatDateTime(item.submitted_at),
  }));

  return (
    <div className="space-y-6">
      <ReviewHeader isAdmin={isAdmin} />

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <SearchBar
          onSearch={handleSearch}
          placeholder="Search by title or campus"
          size="sm"
          showButton={false}
          className="sm:max-w-xs"
        />
        <FilterSelect
          label="Status"
          allLabel="Needs review"
          value={filters.status}
          onChange={setFilter("status")}
          // Reviewers never see drafts; the API refuses that status.
          options={SUBMISSION_STATUSES.filter((s) => s !== "DRAFT").map(
            (value) => ({ value, label: STATUS_LABELS[value] }),
          )}
        />
        <FilterSelect
          label="Type"
          allLabel="All types"
          value={filters.submission_type}
          onChange={setFilter("submission_type")}
          options={SUBMISSION_TYPES.map((value) => ({
            value,
            label: TYPE_INFO[value].label,
          }))}
        />
        <FilterSelect
          label="Interest group"
          allLabel="All interest groups"
          value={filters.ig_id}
          onChange={setFilter("ig_id")}
          options={igs}
        />
        <DateRange
          from={filters.date_from}
          to={filters.date_to}
          onFrom={setFilter("date_from")}
          onTo={setFilter("date_to")}
        />
      </div>

      {query.isError ? (
        <QueryErrorState
          title="Couldn't load the submissions"
          error={query.error}
          onRetry={() => query.refetch()}
        />
      ) : query.isSuccess && rows.length === 0 && !isFiltered ? (
        <StateDisplay
          variant="no-tasks"
          title="Nothing to review"
          description="Submissions waiting for a decision show up here, longest waiting first."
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
