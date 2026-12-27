"use client";

/**
 * Who holds a role, giving it, and taking it back.
 *
 * 📍 src/features/access-control/components/role-people-tab.tsx
 */

import { Search, Trash2, UserPlus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { QueryErrorState } from "@/components/ui/query-error-state";
import { StateDisplay } from "@/components/ui/state-display";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDebounce } from "@/hooks/use-debounce";
import { formatShortDate } from "@/lib/datetime";
import { useRevokeLink } from "../hooks/use-access-mutations";
import { useRolePeople } from "../hooks/use-access-queries";
import { relativeTime, scopeKindLabel } from "../lib/labels";
import type { Holder, Role } from "../schemas/access.schema";
import { LoadingRows, Pager, PersonCell, SectionCard } from "./access-ui";
import { AssignRoleDialog } from "./assign-role-dialog";

const PER_PAGE = 20;

export function RolePeopleTab({
  role,
  canChange,
}: {
  role: Role;
  /** Whether the caller may give and take back this role (see canHandOut). */
  canChange: boolean;
}) {
  const [pageIndex, setPageIndex] = useState(1);
  const [search, setSearch] = useState("");
  const debounced = useDebounce(search, 300);
  const people = useRolePeople(role.id, {
    pageIndex,
    perPage: PER_PAGE,
    search: debounced,
  });
  const revoke = useRevokeLink();
  const [assigning, setAssigning] = useState(false);
  const [takingBack, setTakingBack] = useState<Holder | null>(null);
  const editable = canChange;
  const holders = people.data?.data ?? [];

  return (
    <SectionCard
      title={`${role.holders.toLocaleString("en-IN")} ${
        role.holders === 1 ? "person holds" : "people hold"
      } ${role.title}`}
      action={
        editable && (
          <Button size="sm" onClick={() => setAssigning(true)}>
            <UserPlus className="size-4" aria-hidden /> Give {role.title}
          </Button>
        )
      }
    >
      <div className="border-b p-4">
        <div className="relative md:w-72">
          <Search
            className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            aria-label="Search people"
            placeholder="Search by name or muid"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPageIndex(1);
            }}
            className="pl-9"
          />
        </div>
      </div>

      {people.isLoading ? (
        <LoadingRows />
      ) : people.isError ? (
        <QueryErrorState
          title="Couldn't load who holds this role."
          error={people.error}
          onRetry={() => people.refetch()}
        />
      ) : holders.length === 0 ? (
        <StateDisplay
          variant="no-results"
          size="sm"
          title={debounced ? "Nobody matches." : "Nobody holds this role yet."}
          description=""
        />
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Member</TableHead>
                <TableHead>Place</TableHead>
                <TableHead>Given by</TableHead>
                <TableHead>Since</TableHead>
                <TableHead>Ends</TableHead>
                {editable && (
                  <TableHead className="w-12">
                    <span className="sr-only">Take back</span>
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {holders.map((holder) => (
                <TableRow key={holder.link_id}>
                  <TableCell>
                    <PersonCell person={holder.user} />
                  </TableCell>
                  <TableCell className="text-sm">
                    {holder.ig?.name ?? scopeKindLabel(role.scope_kind)}
                  </TableCell>
                  <TableCell className="text-sm">
                    {holder.assigned_by?.full_name ?? "—"}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm">
                    {relativeTime(holder.created_at)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm">
                    {holder.expires_at
                      ? formatShortDate(holder.expires_at)
                      : "—"}
                  </TableCell>
                  {editable && (
                    <TableCell>
                      <Button
                        variant="plain-destructive"
                        size="icon-sm"
                        aria-label={`Take ${role.title} back from ${holder.user.full_name}`}
                        onClick={() => setTakingBack(holder)}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pager
            pagination={people.data?.pagination}
            pageIndex={pageIndex}
            onPage={setPageIndex}
          />
        </>
      )}

      <AssignRoleDialog
        open={assigning}
        onOpenChange={setAssigning}
        role={role}
      />
      <ConfirmDialog
        open={!!takingBack}
        onOpenChange={(open) => !open && setTakingBack(null)}
        title={`Take ${role.title} back?`}
        description={
          takingBack
            ? `${takingBack.user.full_name} loses everything ${role.title} gives, at once. It can be undone from the audit log.`
            : ""
        }
        confirmLabel="Take back"
        isPending={revoke.isPending}
        onConfirm={() =>
          takingBack &&
          revoke.mutate(
            { roleId: role.id, linkId: takingBack.link_id },
            { onSettled: () => setTakingBack(null) },
          )
        }
      />
    </SectionCard>
  );
}
