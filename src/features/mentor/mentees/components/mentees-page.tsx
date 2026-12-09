"use client";

import { MessageSquarePlus } from "lucide-react";
import { useState } from "react";
import Pagination from "@/components/dashboard/table/pagination";
import Table, { type Data } from "@/components/dashboard/table/Table";
import TableTop from "@/components/dashboard/table/TableTop";
import THead from "@/components/dashboard/table/Thead";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useMentees } from "../hooks/use-mentees";

import { ParticipantHistorySheet } from "./participant-history-sheet";
import { SessionFeedbackDialog } from "./session-feedback-dialog";

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

const STATUS_VARIANTS: Record<
  string,
  {
    label: string;
    variant: "default" | "secondary" | "destructive" | "outline";
  }
> = {
  ATTENDED: { label: "Attended", variant: "default" },
  ABSENT: { label: "Absent", variant: "destructive" },
  INVITED: { label: "Invited", variant: "secondary" },
};

const COLUMNS = [
  { column: "user_full_name", Label: "Mentee", isSortable: false },
  { column: "last_attendance_status", Label: "Last Status", isSortable: false },
  { column: "session_count", Label: "Sessions", isSortable: false },
  { column: "feedback", Label: "Feedback", isSortable: false },
];

export function MenteesPage({ title = "Mentees" }: { title?: string } = {}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  // Participant-sheet state: tracks which session's participants to show
  const [participantSheet, setParticipantSheet] = useState<{
    open: boolean;
    sessionId: string | null;
  }>({ open: false, sessionId: null });

  const [feedbackDialog, setFeedbackDialog] = useState<{
    open: boolean;
    sessionId: string;
    sessionTitle: string;
  }>({ open: false, sessionId: "", sessionTitle: "" });

  const { data, isLoading } = useMentees();

  // Client-side search filter on name or mu_id
  const mentees = (data?.data ?? []).filter((m) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      m.user_full_name.toLowerCase().includes(q) ||
      (m.mu_id ?? "").toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(mentees.length / perPage));
  const pageItems = mentees.slice((page - 1) * perPage, page * perPage);
  const rowKey = (m: (typeof mentees)[number]) =>
    m.id || `${m.user_id}-${m.last_session_id}`;
  const rows: Data[] = pageItems.map((m) => ({
    id: rowKey(m),
    user_full_name: m.user_full_name,
    last_attendance_status: m.last_attendance_status ?? "",
    session_count: m.session_count,
    feedback: "",
  }));

  function _openParticipants(sessionId: string) {
    setParticipantSheet({ open: true, sessionId });
  }

  function openFeedback(sessionId: string, sessionTitle: string) {
    setFeedbackDialog({ open: true, sessionId, sessionTitle });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">{title}</h1>
            {data && (
              <p className="text-sm text-muted-foreground">
                {data.totalItems} mentee{data.totalItems !== 1 ? "s" : ""}
              </p>
            )}
          </div>
        </div>
      </div>

      <div data-tour-id="page:mentor-mentees:search">
        <TableTop
          onSearchText={(text) => {
            setSearch(text);
            setPage(1);
          }}
          onPerPageNumber={(n) => {
            setPerPage(n);
            setPage(1);
          }}
          CSV=""
          perPage={perPage}
          perPageOptions={[10, 25, 50, 100]}
          searchPlaceholder="Search mentees..."
          searchSize="sm"
          searchPosition="left"
        />
      </div>

      <div data-tour-id="page:mentor-mentees:table">
        <Table
          rows={rows}
          isLoading={isLoading}
          page={page}
          perPage={perPage}
          columnOrder={COLUMNS}
          customCellRender={(column, row) => {
            const mentee = pageItems.find((m) => rowKey(m) === row.id);
            if (!mentee) return null;
            if (column === "user_full_name") {
              return (
                <div className="flex items-center gap-2">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="text-xs">
                      {getInitials(mentee.user_full_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-medium">{mentee.user_full_name}</p>
                    {mentee.mu_id && (
                      <p className="text-xs text-muted-foreground">
                        {mentee.mu_id}
                      </p>
                    )}
                  </div>
                </div>
              );
            }
            if (column === "last_attendance_status") {
              const status = mentee.last_attendance_status
                ? STATUS_VARIANTS[mentee.last_attendance_status]
                : null;
              return status ? (
                <Badge variant={status.variant}>{status.label}</Badge>
              ) : (
                <span className="text-sm text-muted-foreground">—</span>
              );
            }
            if (column === "feedback") {
              return (
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5"
                  onClick={() =>
                    openFeedback(
                      mentee.last_session_id,
                      `Session with ${mentee.user_full_name}`,
                    )
                  }
                >
                  <MessageSquarePlus className="size-3.5" />
                  Feedback
                </Button>
              );
            }
            return null;
          }}
        >
          <THead columnOrder={COLUMNS} onIconClick={() => {}} action={false} />
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            perPage={perPage}
            totalCount={mentees.length}
            currentPageCount={pageItems.length}
            handlePreviousClick={() => setPage((p) => Math.max(1, p - 1))}
            handleNextClick={() => setPage((p) => p + 1)}
          />
        </Table>
        {!isLoading && mentees.length === 0 && (
          <p className="mt-2 text-center text-sm text-muted-foreground">
            {search ? "No mentees match your search." : "No mentees yet."}
          </p>
        )}
      </div>

      {/* Participant sheet — scoped to mentee's last session */}
      <ParticipantHistorySheet
        open={participantSheet.open}
        onOpenChange={(open) =>
          setParticipantSheet((prev) => ({ ...prev, open }))
        }
        sessionId={participantSheet.sessionId}
      />

      <SessionFeedbackDialog
        open={feedbackDialog.open}
        onOpenChange={(open) =>
          setFeedbackDialog((prev) => ({ ...prev, open }))
        }
        sessionId={feedbackDialog.sessionId}
        sessionTitle={feedbackDialog.sessionTitle}
      />
    </div>
  );
}
