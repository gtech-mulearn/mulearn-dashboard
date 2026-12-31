"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import Pagination from "@/components/dashboard/table/pagination";
import { SearchBar } from "@/components/dashboard/table/SearchBar";
import Table from "@/components/dashboard/table/Table";
import THead from "@/components/dashboard/table/Thead";
import { QueryErrorState } from "@/components/ui/query-error-state";
import { StateDisplay } from "@/components/ui/state-display";
import { useCampusScoreLogs } from "../hooks";
import { describeLog } from "../lib/describe-log";
import { formatDateTime } from "../lib/format";
import { LOG_ACTION_LABELS, LOG_ENTITY_LABELS } from "../lib/labels";
import { type CampusScoreLog, LOG_ACTIONS, LOG_ENTITIES } from "../schemas";
import { DateRange } from "./date-range";
import { FilterSelect } from "./filter-select";
import { REVIEW_BASE, ReviewHeader } from "./review-nav";

const PER_PAGE = 20;

const COLUMNS = [
  { column: "created_at", Label: "When", isSortable: false },
  { column: "actor", Label: "Who", isSortable: false },
  { column: "action", Label: "Action", isSortable: false },
  { column: "change", Label: "What changed", isSortable: false },
  { column: "record", Label: "Record", isSortable: false },
];

const labelled = <T extends string>(
  values: readonly T[],
  labels: Record<T, string>,
) => values.map((value) => ({ value, label: labels[value] }));

function LogCell({ column, log }: { column: string; log: CampusScoreLog }) {
  const isTask = log.entity_name === "campus_cvp_task";
  switch (column) {
    case "created_at":
      return (
        <span className="whitespace-nowrap">
          {formatDateTime(log.created_at)}
        </span>
      );
    case "actor":
      return (
        <>{log.actor ? `${log.actor.full_name} (${log.actor.muid})` : "—"}</>
      );
    case "action":
      return (
        <>
          {LOG_ACTION_LABELS[
            log.action_type as keyof typeof LOG_ACTION_LABELS
          ] ?? log.action_type}
        </>
      );
    case "change":
      return (
        <div className="max-w-md">
          {describeLog(log).map((line) => (
            <p key={line} className="line-clamp-2" title={line}>
              {line}
            </p>
          ))}
          {/* A task's remarks only repeat "created", "updated" or "deleted". */}
          {!isTask && log.remarks && (
            <p className="text-muted-foreground">Note: {log.remarks}</p>
          )}
        </div>
      );
    default:
      return (
        <Link
          href={`${REVIEW_BASE}/${isTask ? "cvp-tasks/" : ""}${log.entity_id}`}
          className="text-primary hover:underline"
        >
          Open {isTask ? "task" : "submission"}
        </Link>
      );
  }
}

export function LogsView() {
  const [filters, setFilters] = useState({
    entity_name: "",
    action_type: "",
    actor: "",
    date_from: "",
    date_to: "",
  });
  const [page, setPage] = useState(1);

  const setFilter = (key: keyof typeof filters) => (value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };
  const handleActor = useCallback((value: string) => {
    setFilters((current) => ({
      ...current,
      actor: value.trim().toLowerCase(),
    }));
    setPage(1);
  }, []);

  const query = useCampusScoreLogs({
    ...filters,
    pageIndex: page,
    perPage: PER_PAGE,
  });
  const logs = query.data?.data ?? [];
  const pagination = query.data?.pagination;

  return (
    <div className="space-y-6">
      <ReviewHeader isAdmin />

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <SearchBar
          onSearch={handleActor}
          placeholder="Full MUID, e.g. asha@mulearn"
          size="sm"
          showButton={false}
          className="sm:max-w-xs"
        />
        <FilterSelect
          label="Record"
          allLabel="All records"
          value={filters.entity_name}
          onChange={setFilter("entity_name")}
          options={labelled(LOG_ENTITIES, LOG_ENTITY_LABELS)}
        />
        <FilterSelect
          label="Action"
          allLabel="All actions"
          value={filters.action_type}
          onChange={setFilter("action_type")}
          options={labelled(LOG_ACTIONS, LOG_ACTION_LABELS)}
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
          title="Couldn't load the activity log"
          error={query.error}
          onRetry={() => query.refetch()}
        />
      ) : query.isSuccess &&
        logs.length === 0 &&
        !Object.values(filters).some(Boolean) ? (
        <StateDisplay
          variant="no-results"
          title="Nothing logged yet"
          description="Submissions, reviews and volunteer task changes show up here."
        />
      ) : (
        <Table
          rows={logs.map(({ id }) => ({ id }))}
          customCellRender={(column, row) => {
            const log = logs.find(({ id }) => id === row.id);
            return log ? <LogCell column={column} log={log} /> : null;
          }}
          isLoading={query.isLoading}
          page={page}
          perPage={PER_PAGE}
          columnOrder={COLUMNS}
        >
          <THead columnOrder={COLUMNS} onIconClick={() => {}} action={false} />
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
