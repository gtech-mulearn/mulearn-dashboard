"use client";

import { useState } from "react";
import { QueryErrorState } from "@/components/ui/query-error-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAppraisalLeadReport } from "@/features/intern";
import { PeriodFilter, type TPeriod } from "./period-filter";

/** How often each Lead's tasks were changed by an Appraiser. */
export function LeadReport() {
  const [period, setPeriod] = useState<TPeriod>({});
  const { data, isLoading, isError, error, refetch } =
    useAppraisalLeadReport(period);

  return (
    <div className="space-y-4 pt-2">
      <div className="flex flex-wrap gap-3">
        <PeriodFilter value={period} onChange={setPeriod} />
      </div>
      {isError ? (
        <QueryErrorState
          title="Could not load the Lead report."
          error={error}
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <Skeleton className="h-40 w-full rounded-xl" />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Lead</TableHead>
                <TableHead>Appraised</TableHead>
                <TableHead>Changed</TableHead>
                <TableHead>Complexity raised</TableHead>
                <TableHead>Complexity lowered</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.map((row) => (
                <TableRow key={row.lead.id}>
                  <TableCell className="pl-4">
                    <p className="font-semibold">{row.lead.full_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {row.lead.muid}
                    </p>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {row.appraised}
                  </TableCell>
                  <TableCell className="tabular-nums">{row.adjusted}</TableCell>
                  <TableCell className="tabular-nums">{row.raised}</TableCell>
                  <TableCell className="tabular-nums">{row.lowered}</TableCell>
                </TableRow>
              ))}
              {data?.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-8 text-center text-muted-foreground"
                  >
                    No appraised tasks in this period.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
