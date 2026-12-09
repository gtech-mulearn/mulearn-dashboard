"use client";

import { format } from "date-fns";
import { useState } from "react";
import Table from "@/components/dashboard/table/Table";
import THead from "@/components/dashboard/table/Thead";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatSessionType } from "@/lib/enum-casing";
import { useIncomingRequests } from "../hooks/use-student-requests";
import type { StudentSessionRequest } from "../schemas";
import { VerifyRequestDialog } from "./verify-request-dialog";

function formatMode(mode: string | null | undefined) {
  if (!mode) return "Unknown";
  return mode.charAt(0).toUpperCase() + mode.slice(1).toLowerCase();
}

/** No type = a global (any-IG) request. */
function sessionTypeLabel(type: string | undefined) {
  return type ? formatSessionType(type) : "Global";
}

const COLUMNS = [
  { column: "requested_by", Label: "Requested By", isSortable: false },
  { column: "title", Label: "Title", isSortable: false },
  { column: "entity", Label: "Entity", isSortable: false },
  { column: "proposed_time", Label: "Proposed Time", isSortable: false },
];

export function IncomingRequestsList() {
  const { data, isLoading } = useIncomingRequests({});
  const [selectedRequest, setSelectedRequest] =
    useState<StudentSessionRequest | null>(null);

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

  if (requests.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center text-muted-foreground border rounded-lg bg-muted/20">
        <p>No incoming session requests found.</p>
      </div>
    );
  }

  return (
    <>
      <Table
        rows={requests.map((r) => ({ id: r.id }))}
        page={1}
        perPage={requests.length}
        columnOrder={COLUMNS}
        id={["id"]}
        customCellRender={(column, row) => {
          const req = requests.find((r) => r.id === row.id);
          if (!req) return null;
          if (column === "requested_by") {
            return (
              <div>
                <div className="font-medium">{req.requested_by_name}</div>
                <div className="text-xs text-muted-foreground">
                  {req.requested_by_muid}
                </div>
              </div>
            );
          }
          if (column === "title") {
            return (
              <div>
                <div className="font-medium">{req.title}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {formatMode(req.mode)} •{" "}
                  {req.max_participants
                    ? `Max ${req.max_participants} pax`
                    : "No limit"}
                </div>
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
          if (column === "proposed_time") {
            return (
              <div>
                <div className="text-sm">
                  {format(new Date(req.starts_at), "MMM d, yyyy")}
                </div>
                <div className="text-xs text-muted-foreground">
                  {format(new Date(req.starts_at), "h:mm a")} -{" "}
                  {format(new Date(req.ends_at), "h:mm a")}
                </div>
              </div>
            );
          }
          return null;
        }}
        customActionRender={(row) => {
          const req = requests.find((r) => r.id === row.id);
          if (!req) return null;
          return req.status === "REQUESTED" ||
            req.status === "PENDING_APPROVAL" ? (
            <Button size="sm" onClick={() => setSelectedRequest(req)}>
              Review
            </Button>
          ) : (
            <Badge variant="outline">{req.status}</Badge>
          );
        }}
      >
        <THead columnOrder={COLUMNS} onIconClick={() => {}} action />
        {null}
      </Table>

      <VerifyRequestDialog
        request={selectedRequest}
        open={!!selectedRequest}
        onOpenChange={(v) => !v && setSelectedRequest(null)}
      />
    </>
  );
}
