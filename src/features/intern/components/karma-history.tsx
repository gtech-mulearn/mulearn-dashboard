"use client";

import { useState } from "react";
import { Blank } from "@/components/dashboard/table/Blank";
import Pagination from "@/components/dashboard/table/pagination";
import Table from "@/components/dashboard/table/Table";
import THead from "@/components/dashboard/table/Thead";
import { QueryErrorState } from "@/components/ui/query-error-state";
import { useInternActivityLog } from "../hooks/use-intern";
import type { TInternActivityLog } from "../types";

const SOURCE_LABELS: Record<string, string> = {
  TASK_VERIFIED: "Task",
  TASK_APPRAISED: "Task",
  DAILY_LOG: "Timesheet",
  MONTHLY_REVIEW: "Monthly Review",
} satisfies Record<TInternActivityLog["source"], string>;

const PER_PAGE = 10;

const COLUMN_ORDER = [
  {
    column: "task_title",
    Label: "Activity",
    isSortable: false,
    wrap: (title: string, _id: string, row: { hashtag?: unknown }) => (
      <>
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <p className="text-xs font-mono text-brand-blue break-all">
          {String(row.hashtag ?? "")}
        </p>
      </>
    ),
  },
  {
    column: "source",
    Label: "Source",
    isSortable: false,
    wrap: (source: string) => <span>{SOURCE_LABELS[source] ?? source}</span>,
  },
  { column: "created_at", Label: "Date", isSortable: false },
  { column: "karma", Label: "Karma", isSortable: false },
];

/** Karma rows from `intern/overview/activity/`, newest first. */
export function KarmaHistory() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error, refetch } = useInternActivityLog({
    page,
    perPage: PER_PAGE,
    sortBy: "-created_at",
  });
  const rows = (data?.data ?? []).map((row) => ({ ...row }));
  const totalPages = data?.pagination.totalPages || 1;
  const pending = data?.pending_appraisal ?? [];

  return (
    <section className="space-y-4">
      <h3 className="text-xl font-semibold text-foreground">Karma History</h3>
      {pending.length > 0 && (
        <div className="space-y-2 rounded-xl border border-warning/30 bg-warning/5 p-4">
          <p className="text-sm font-semibold text-foreground">
            Waiting for appraisal
          </p>
          <ul className="divide-y divide-border/20">
            {pending.map((task) => (
              <li
                key={task.task_id}
                className="flex items-center justify-between gap-4 py-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground break-words">
                    {task.task_title}
                  </p>
                  {task.hashtag && (
                    <p className="text-xs font-mono text-brand-blue break-all">
                      {task.hashtag}
                    </p>
                  )}
                </div>
                <span className="shrink-0 text-xs font-semibold text-warning">
                  about {task.pending_karma} karma
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {isError && !data ? (
        <QueryErrorState
          title="Could not load karma history."
          error={error}
          // A later page has no pagination to go back with, so return to page 1.
          onRetry={() => (page === 1 ? refetch() : setPage(1))}
        />
      ) : (
        <Table
          rows={rows}
          isLoading={isLoading}
          page={page}
          perPage={PER_PAGE}
          columnOrder={COLUMN_ORDER}
        >
          <THead
            columnOrder={COLUMN_ORDER}
            onIconClick={() => {}}
            action={false}
          />
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            perPage={PER_PAGE}
            currentPageCount={rows.length}
            handlePreviousClick={() => setPage((p) => p - 1)}
            handleNextClick={() => setPage((p) => p + 1)}
          />
          <Blank />
        </Table>
      )}
    </section>
  );
}
