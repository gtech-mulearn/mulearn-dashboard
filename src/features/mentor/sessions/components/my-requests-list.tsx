"use client";

import { format } from "date-fns";
import { useState } from "react";
import Pagination from "@/components/dashboard/table/pagination";
import Table from "@/components/dashboard/table/Table";
import THead from "@/components/dashboard/table/Thead";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatSessionType } from "@/lib/enum-casing";
import { useMyRequests } from "../hooks/use-student-requests";

function getStatusColor(status: string) {
  switch (status) {
    case "REQUESTED":
      return "secondary";
    case "APPROVED":
    case "SCHEDULED":
      return "default";
    case "REJECTED":
      return "destructive";
    default:
      return "outline";
  }
}

function formatMode(mode: string | null | undefined) {
  if (!mode) return "Unknown";
  return mode.charAt(0).toUpperCase() + mode.slice(1).toLowerCase();
}

/** No type = a global (any-IG) request. */
function sessionTypeLabel(type: string | undefined) {
  return type ? formatSessionType(type) : "Global";
}

const COLUMNS = [
  { column: "title", Label: "Title", isSortable: false },
  { column: "entity", Label: "Entity", isSortable: false },
  { column: "mode", Label: "Mode", isSortable: false },
  { column: "proposed_time", Label: "Proposed Time", isSortable: false },
  { column: "status", Label: "Status", isSortable: false },
];

export function MyRequestsList() {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useMyRequests({ pageIndex: page, perPage: 10 });

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: Static skeleton list
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }

  const requests = data?.data ?? [];
  const totalPages = data?.totalPages ?? 1;
  const totalCount = data?.totalCount;

  if (requests.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center text-muted-foreground border rounded-lg bg-muted/20">
        <p>You haven't requested any sessions yet.</p>
      </div>
    );
  }

  return (
    <Table
      rows={requests.map((r) => ({ id: r.id }))}
      page={page}
      perPage={10}
      columnOrder={COLUMNS}
      customCellRender={(column, row) => {
        const req = requests.find((r) => r.id === row.id);
        if (!req) return null;
        if (column === "title") {
          return (
            <div className="font-medium">
              {req.title}
              {req.description && (
                <p className="mt-1 max-w-xs truncate text-xs font-normal text-muted-foreground">
                  {req.description}
                </p>
              )}
            </div>
          );
        }
        if (column === "entity") {
          return (
            <div>
              {req.entity_name ? (
                req.entity_name
              ) : (
                <span className="text-muted-foreground">Global</span>
              )}
              <div className="mt-0.5 text-xs text-muted-foreground">
                {sessionTypeLabel(req.session_type)}
              </div>
            </div>
          );
        }
        if (column === "mode") {
          return <Badge variant="outline">{formatMode(req.mode)}</Badge>;
        }
        if (column === "proposed_time") {
          return (
            <div>
              <div className="text-sm">
                {format(new Date(req.starts_at), "MMM d, yyyy h:mm a")}
              </div>
              <div className="text-xs text-muted-foreground">
                to {format(new Date(req.ends_at), "h:mm a")}
              </div>
            </div>
          );
        }
        if (column === "status") {
          return (
            <div>
              <Badge variant={getStatusColor(req.status ?? "Pending")}>
                {req.status}
              </Badge>
              {req.status === "REJECTED" && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Declined by the mentors.
                </p>
              )}
              {req.status === "SCHEDULED" && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Approved! your session is live.
                </p>
              )}
            </div>
          );
        }
        return null;
      }}
    >
      <THead columnOrder={COLUMNS} onIconClick={() => {}} action={false} />
      {totalPages > 1 && (
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          handleNextClick={() => setPage((p) => Math.min(p + 1, totalPages))}
          handlePreviousClick={() => setPage((p) => Math.max(p - 1, 1))}
          perPage={10}
          totalCount={totalCount}
        />
      )}
    </Table>
  );
}
