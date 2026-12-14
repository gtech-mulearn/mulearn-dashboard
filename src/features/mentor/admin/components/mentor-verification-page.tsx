"use client";

import {
  CheckCircle,
  Eye,
  GitPullRequestArrow,
  ShieldCheck,
  ShieldOff,
  UserPlus,
  Users,
  UserX,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { DataTableErrorBoundary } from "@/components/dashboard/DataTableErrorBoundary";
import Pagination from "@/components/dashboard/table/pagination";
import { RowActionButton } from "@/components/dashboard/table/row-action-button";
import { nextSortState } from "@/components/dashboard/table/sort-cycle";
import type { Data } from "@/components/dashboard/table/Table";
import Table from "@/components/dashboard/table/Table";
import TableTop from "@/components/dashboard/table/TableTop";
import THead from "@/components/dashboard/table/Thead";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TooltipProvider } from "@/components/ui/tooltip";
import { formatShortDate } from "@/lib/datetime";
import {
  useMentorChangeRequests,
  useMentorList,
  useRevokeMentorAssignment,
} from "../hooks/use-mentor-verify";
import { isActionable, resolveStatus, statusBadge } from "../lib/status";
import type { MentorApplicationListItem } from "../schemas";
import { AssignMentorsDialog } from "./assign-mentors-dialog";
import { DeactivatedMentorsTab } from "./deactivated-mentors-tab";
import { MentorApplicationSheet } from "./mentor-application-sheet";
import { MentorGrantsSheet } from "./mentor-grants-sheet";
import { MentorRosterTab } from "./mentor-roster-tab";
import { MentorVerifyDialog } from "./mentor-verify-dialog";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getDisplayName(m: MentorApplicationListItem): string {
  return m.user_full_name ?? m.full_name ?? "—";
}

function getStatusBadge(m: MentorApplicationListItem) {
  const { label, variant } = statusBadge(resolveStatus(m));
  return <Badge variant={variant}>{label}</Badge>;
}

// ─── Table Component ──────────────────────────────────────────────────────────

// Sortable keys must exist in MentorListAPI / MentorChangeRequestListAPI
// sort_fields (mulearnbackend/api/dashboard/mentor/mentor_views.py) — pinned
// by features/role-verification/lib/sort-contract.test.ts.
export const APPLICATION_COLUMNS = [
  { column: "user_full_name", Label: "Name", isSortable: true },
  { column: "email", Label: "Email", isSortable: false },
  { column: "status", Label: "Status", isSortable: true },
  { column: "mentor_tier", Label: "Tier", isSortable: false },
  { column: "created_at", Label: "Applied", isSortable: true },
];

// Change requests can't sort by status (that view only allows created_at
// and user_full_name), and every change request is PENDING anyway.
export const CHANGE_REQUEST_COLUMNS = APPLICATION_COLUMNS.map((c) =>
  c.column === "status" ? { ...c, isSortable: false } : c,
);

function MentorTable({
  items,
  isLoading,
  showActions,
  columns,
  onSort,
  onView,
  onVerify,
  onScopes,
  onRevokeTier,
  page,
  perPage,
  totalPages,
  totalCount,
  onPageChange,
}: {
  items: MentorApplicationListItem[] | undefined;
  isLoading: boolean;
  showActions: boolean;
  columns: typeof APPLICATION_COLUMNS;
  onSort: (column: string) => void;
  onView: (m: MentorApplicationListItem) => void;
  onVerify: (
    m: MentorApplicationListItem,
    action: "approve" | "reject",
  ) => void;
  onScopes: (m: MentorApplicationListItem) => void;
  onRevokeTier: (m: MentorApplicationListItem) => void;
  page: number;
  perPage: number;
  totalPages: number;
  totalCount: number | undefined;
  onPageChange: (page: number) => void;
}) {
  const rows: Data[] = (items ?? []).map((m) => ({
    id: m.id,
    user_full_name: getDisplayName(m),
    muid: m.muid ?? "",
    email: m.user_email ?? m.email ?? "—",
    status: resolveStatus(m),
    mentor_tier: m.mentor_tier ?? "",
    created_at: formatShortDate(m.created_at),
  }));

  const customCellRender = (column: string, row: Data) => {
    const m = items?.find((item) => item.id === row.id);
    if (!m) return null;
    if (column === "user_full_name") {
      return (
        <div>
          <p className="font-medium">{getDisplayName(m)}</p>
          {m.muid && <p className="text-xs text-muted-foreground">{m.muid}</p>}
        </div>
      );
    }
    if (column === "status") return getStatusBadge(m);
    if (column === "mentor_tier") {
      return m.mentor_tier ? (
        <Badge variant="outline">{m.mentor_tier}</Badge>
      ) : (
        <span className="text-muted-foreground">—</span>
      );
    }
    return null;
  };

  if (!isLoading && (!items || items.length === 0)) {
    return (
      <div className="flex min-h-[200px] flex-col items-center justify-center gap-2 text-muted-foreground">
        <CheckCircle className="h-8 w-8" />
        <p className="text-sm">No applications found.</p>
      </div>
    );
  }

  return (
    <DataTableErrorBoundary>
      <Table
        rows={rows}
        isLoading={isLoading}
        page={page}
        perPage={perPage}
        columnOrder={columns}
        id={showActions ? ["id"] : undefined}
        customCellRender={customCellRender}
        customActionRender={
          showActions
            ? (row) => {
                const m = items?.find((item) => item.id === row.id);
                if (!m) return null;
                return (
                  <>
                    <RowActionButton
                      icon={Eye}
                      label="View"
                      onClick={() => onView(m)}
                    />
                    {isActionable(m) && (
                      <>
                        <RowActionButton
                          icon={CheckCircle}
                          label="Approve"
                          tone="success"
                          onClick={() => onVerify(m, "approve")}
                        />
                        <RowActionButton
                          icon={XCircle}
                          label="Reject"
                          tone="destructive"
                          onClick={() => onVerify(m, "reject")}
                        />
                      </>
                    )}
                    <RowActionButton
                      icon={ShieldCheck}
                      label="Scopes"
                      onClick={() => onScopes(m)}
                    />
                    {resolveStatus(m) === "APPROVED" && m.muid && (
                      <RowActionButton
                        icon={ShieldOff}
                        label="Revoke tier"
                        tone="destructive"
                        onClick={() => onRevokeTier(m)}
                      />
                    )}
                  </>
                );
              }
            : undefined
        }
      >
        <THead
          columnOrder={columns}
          onIconClick={onSort}
          action={Boolean(showActions)}
        />
        <div className="p-4">
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            perPage={perPage}
            totalCount={totalCount}
            currentPageCount={items?.length}
            handlePreviousClick={() => onPageChange(Math.max(1, page - 1))}
            handleNextClick={() => onPageChange(page + 1)}
          />
        </div>
      </Table>
    </DataTableErrorBoundary>
  );
}

// ─── Page Component ───────────────────────────────────────────────────────────

export function MentorVerificationPanel() {
  const [search, setSearch] = useState("");
  const [perPage, setPerPage] = useState(10);
  const [pendingPage, setPendingPage] = useState(1);
  const [allPage, setAllPage] = useState(1);
  const [changeRequestsPage, setChangeRequestsPage] = useState(1);
  const [verifyState, setVerifyState] = useState<{
    mentor: MentorApplicationListItem;
    action: "approve" | "reject";
  } | null>(null);
  const [grantsFor, setGrantsFor] = useState<MentorApplicationListItem | null>(
    null,
  );
  const [assignOpen, setAssignOpen] = useState(false);
  const [revokeFor, setRevokeFor] = useState<MentorApplicationListItem | null>(
    null,
  );
  const [pendingSort, setPendingSort] = useState("");
  const [allSort, setAllSort] = useState("");
  const [changeRequestsSort, setChangeRequestsSort] = useState("");
  const [viewFor, setViewFor] = useState<MentorApplicationListItem | null>(
    null,
  );
  const revokeAssignment = useRevokeMentorAssignment();

  const { data: pending, isLoading: pendingLoading } = useMentorList({
    status: "PENDING",
    search: search || undefined,
    page: pendingPage,
    perPage,
    sortBy: pendingSort || undefined,
  });
  const { data: all, isLoading: allLoading } = useMentorList({
    search: search || undefined,
    page: allPage,
    perPage,
    sortBy: allSort || undefined,
  });
  const { data: changeRequests, isLoading: changeRequestsLoading } =
    useMentorChangeRequests({
      search: search || undefined,
      page: changeRequestsPage,
      perPage,
      sortBy: changeRequestsSort || undefined,
    });

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0 flex-1">
            <TableTop
              onSearchText={(text) => {
                setSearch(text);
                setPendingPage(1);
                setAllPage(1);
                setChangeRequestsPage(1);
              }}
              onPerPageNumber={(n) => {
                setPerPage(n);
                setPendingPage(1);
                setAllPage(1);
                setChangeRequestsPage(1);
              }}
              CSV=""
              perPage={perPage}
              perPageOptions={[10, 25, 50, 100]}
              searchPlaceholder="Search by name or email…"
              searchSize="sm"
              searchPosition="left"
            />
          </div>
          <Button className="gap-2" onClick={() => setAssignOpen(true)}>
            <UserPlus className="h-4 w-4" />
            Assign mentors
          </Button>
        </div>

        <Tabs defaultValue="pending">
          <TabsList>
            <TabsTrigger value="pending" className="gap-1.5">
              Pending
              {pending && pending.totalItems > 0 && (
                <Badge variant="secondary" className="ml-1">
                  {pending.totalItems}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="all" className="gap-1.5">
              All Applications
            </TabsTrigger>
            <TabsTrigger value="change-requests" className="gap-1.5">
              <GitPullRequestArrow className="h-3.5 w-3.5" />
              Change Requests
              {changeRequests && changeRequests.totalItems > 0 && (
                <Badge variant="secondary" className="ml-1">
                  {changeRequests.totalItems}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="roster" className="gap-1.5">
              <Users className="h-3.5 w-3.5" />
              Roster
            </TabsTrigger>
            <TabsTrigger value="deactivated" className="gap-1.5">
              <UserX className="h-3.5 w-3.5" />
              Deactivated
            </TabsTrigger>
          </TabsList>

          <TabsContent value="pending" className="mt-4">
            <MentorTable
              items={pending?.data}
              isLoading={pendingLoading}
              showActions
              columns={APPLICATION_COLUMNS}
              onSort={(column) => {
                setPendingPage(1);
                setPendingSort((prev) => nextSortState(prev, column));
              }}
              onView={setViewFor}
              onVerify={(m, action) => setVerifyState({ mentor: m, action })}
              onScopes={setGrantsFor}
              onRevokeTier={setRevokeFor}
              page={pendingPage}
              perPage={perPage}
              totalPages={pending?.totalPages ?? 1}
              totalCount={pending?.totalItems}
              onPageChange={setPendingPage}
            />
          </TabsContent>

          <TabsContent value="all" className="mt-4">
            <MentorTable
              items={all?.data}
              isLoading={allLoading}
              showActions
              columns={APPLICATION_COLUMNS}
              onSort={(column) => {
                setAllPage(1);
                setAllSort((prev) => nextSortState(prev, column));
              }}
              onView={setViewFor}
              onVerify={(m, action) => setVerifyState({ mentor: m, action })}
              onScopes={setGrantsFor}
              onRevokeTier={setRevokeFor}
              page={allPage}
              perPage={perPage}
              totalPages={all?.totalPages ?? 1}
              totalCount={all?.totalItems}
              onPageChange={setAllPage}
            />
          </TabsContent>

          {/* ── Change Requests tab ─────────────────────────────────────────
               Shows PENDING applications from users who are already approved
               for the same tier (affiliation-change requests). Same shape as
               /list/, so MentorTable works unchanged. Admin can approve/reject
               directly from here. */}
          <TabsContent value="change-requests" className="mt-4">
            <MentorTable
              items={changeRequests?.data}
              isLoading={changeRequestsLoading}
              showActions
              columns={CHANGE_REQUEST_COLUMNS}
              onSort={(column) => {
                setChangeRequestsPage(1);
                setChangeRequestsSort((prev) => nextSortState(prev, column));
              }}
              onView={setViewFor}
              onVerify={(m, action) => setVerifyState({ mentor: m, action })}
              onScopes={setGrantsFor}
              onRevokeTier={setRevokeFor}
              page={changeRequestsPage}
              perPage={perPage}
              totalPages={changeRequests?.totalPages ?? 1}
              totalCount={changeRequests?.totalItems}
              onPageChange={setChangeRequestsPage}
            />
          </TabsContent>

          {/* ── Roster tab ──────────────────────────────────────────────────
               Active APPROVED mentors with avg_rating and rating_count.
               Supports mentor_tier filter and low_rating toggle. */}
          <TabsContent
            value="roster"
            className="mt-4 data-[state=inactive]:hidden"
            forceMount
          >
            <MentorRosterTab />
          </TabsContent>

          <TabsContent value="deactivated" className="mt-4">
            <DeactivatedMentorsTab />
          </TabsContent>
        </Tabs>

        <MentorVerifyDialog
          mentor={verifyState?.mentor ?? null}
          action={verifyState?.action ?? "approve"}
          open={!!verifyState}
          onOpenChange={(v) => !v && setVerifyState(null)}
        />

        <MentorApplicationSheet
          application={viewFor}
          open={Boolean(viewFor)}
          onOpenChange={(v) => !v && setViewFor(null)}
        />

        <MentorGrantsSheet
          mentorId={grantsFor?.id ?? ""}
          mentorName={grantsFor ? getDisplayName(grantsFor) : ""}
          mentorMuid={grantsFor?.muid}
          open={Boolean(grantsFor)}
          onOpenChange={(v) => !v && setGrantsFor(null)}
        />

        <AssignMentorsDialog open={assignOpen} onOpenChange={setAssignOpen} />

        <ConfirmDialog
          open={Boolean(revokeFor)}
          onOpenChange={(v) => !v && setRevokeFor(null)}
          title={
            revokeFor
              ? `Revoke ${revokeFor.mentor_tier ?? "mentor"} from ${getDisplayName(revokeFor)}?`
              : "Revoke tier?"
          }
          description="Removes this tier and all of its scope grants. Their profile, employment, and any other mentor tiers stay intact."
          confirmLabel="Revoke tier"
          isPending={revokeAssignment.isPending}
          onConfirm={() => {
            if (!revokeFor?.muid) return;
            revokeAssignment.mutate(
              {
                muid: revokeFor.muid,
                mentorTier: revokeFor.mentor_tier ?? undefined,
              },
              { onSuccess: () => setRevokeFor(null) },
            );
          }}
        />
      </div>
    </TooltipProvider>
  );
}
