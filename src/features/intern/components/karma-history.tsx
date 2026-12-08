"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useInternActivityLog } from "../hooks/use-intern";
import type { TInternActivityLog } from "../types";

const SOURCE_LABELS: Record<TInternActivityLog["source"], string> = {
  TASK_VERIFIED: "Task",
  DAILY_LOG: "Timesheet",
  MONTHLY_REVIEW: "Monthly Review",
};

/** Karma rows from `intern/overview/activity/`, newest first. */
export function KarmaHistory() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError } = useInternActivityLog({
    page,
    perPage: 10,
    sortBy: "-created_at",
  });
  const rows = data?.data ?? [];
  const totalPages = data?.pagination.totalPages || 1;

  const emptyText = isError
    ? "Could not load karma history."
    : "No karma logged yet.";

  return (
    <section className="space-y-4">
      <h3 className="text-xl font-black tracking-tight text-foreground uppercase">
        Karma History
      </h3>
      <Card className="border-border/40 bg-card/40 backdrop-blur-md overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-6">Activity</TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="pr-6 text-right">Karma</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="pl-6">
                  <p className="text-sm font-bold text-foreground">
                    {row.task_title}
                  </p>
                  <p className="text-[11px] font-mono text-brand-blue break-all">
                    {row.hashtag}
                  </p>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {SOURCE_LABELS[row.source] ?? row.source}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                  {new Date(row.created_at).toLocaleDateString(undefined, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </TableCell>
                <TableCell className="pr-6 text-right font-bold tabular-nums">
                  {row.karma}
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={4}
                  className="text-center py-8 text-sm text-muted-foreground"
                >
                  {isLoading ? <Spinner className="mx-auto" /> : emptyText}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            onClick={() => setPage((p) => p - 1)}
            disabled={page === 1}
          >
            <ChevronLeft className="w-4 h-4 mr-1" /> Prev
          </Button>
          <span className="text-xs font-bold text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            onClick={() => setPage((p) => p + 1)}
            disabled={page >= totalPages}
          >
            Next <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      )}
    </section>
  );
}
