"use client";

/**
 * One person's access: their roles (held or not), the permissions given to
 * them directly, and everything they can do.
 *
 * 📍 src/features/access-control/components/person-access.tsx
 */

import { KeyRound, Trash2, UserPlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { QueryErrorState } from "@/components/ui/query-error-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatShortDate } from "@/lib/datetime";
import {
  useRevokeLink,
  useTakeDirectGrant,
} from "../hooks/use-access-mutations";
import { useCanEdit, usePerson } from "../hooks/use-access-queries";
import { linkState, relativeTime } from "../lib/labels";
import type { DirectGrant, PersonLink } from "../schemas/access.schema";
import { ACCESS_BASE } from "./access-shell";
import {
  LinkStatePill,
  LoadingRows,
  ScopeRulePill,
  SectionCard,
} from "./access-ui";
import { AssignRoleDialog } from "./assign-role-dialog";
import { DirectGrantDialog } from "./direct-grant-dialog";
import { EffectiveTable } from "./effective-table";

function Empty({ text }: { text: string }) {
  return <p className="px-4 py-6 text-sm text-muted-foreground">{text}</p>;
}

export function PersonAccess({ userId }: { userId: string }) {
  const person = usePerson(userId);
  const canEdit = useCanEdit();
  const revoke = useRevokeLink();
  const take = useTakeDirectGrant(userId);
  const [assigning, setAssigning] = useState(false);
  const [granting, setGranting] = useState(false);
  const [linkToRevoke, setLinkToRevoke] = useState<PersonLink | null>(null);
  const [grantToTake, setGrantToTake] = useState<DirectGrant | null>(null);

  if (person.isLoading) return <LoadingRows rows={6} />;
  if (person.isError || !person.data)
    return (
      <QueryErrorState
        title="Couldn't load this person's access."
        error={person.error}
        onRetry={() => person.refetch()}
      />
    );

  const { user, links, direct, effective } = person.data;

  return (
    <div className="space-y-4">
      <SectionCard>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">{user.full_name}</h2>
            <p className="font-mono text-sm text-muted-foreground">
              {user.muid}
            </p>
          </div>
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setGranting(true)}>
                <KeyRound className="size-4" aria-hidden /> Give permission
              </Button>
              <Button onClick={() => setAssigning(true)}>
                <UserPlus className="size-4" aria-hidden /> Give role
              </Button>
            </div>
          )}
        </div>
      </SectionCard>

      <SectionCard title="Roles">
        {links.length === 0 ? (
          <Empty text="No roles." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Role</TableHead>
                <TableHead>Place</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Given by</TableHead>
                <TableHead>Since</TableHead>
                <TableHead>Ends</TableHead>
                {canEdit && (
                  <TableHead className="w-12">
                    <span className="sr-only">Take back</span>
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {links.map((link) => {
                const state = linkState(link);
                return (
                  <TableRow key={link.link_id}>
                    <TableCell>
                      <Link
                        href={`${ACCESS_BASE}/roles/${link.role.id}`}
                        className="font-medium hover:underline"
                      >
                        {link.role.title}
                      </Link>
                    </TableCell>
                    <TableCell className="text-sm">
                      {link.ig?.name ?? "—"}
                    </TableCell>
                    <TableCell>
                      <LinkStatePill state={state} />
                    </TableCell>
                    <TableCell className="text-sm">
                      {link.assigned_by?.full_name ?? "—"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm">
                      {relativeTime(link.created_at)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm">
                      {link.expires_at ? formatShortDate(link.expires_at) : "—"}
                    </TableCell>
                    {canEdit && (
                      <TableCell>
                        {state === "held" && (
                          <Button
                            variant="plain-destructive"
                            size="icon-sm"
                            aria-label={`Take ${link.role.title} back`}
                            onClick={() => setLinkToRevoke(link)}
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </SectionCard>

      <SectionCard title="Given directly">
        {direct.length === 0 ? (
          <Empty text="No permissions given directly." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Permission</TableHead>
                <TableHead>Reaches</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Ends</TableHead>
                <TableHead>Given by</TableHead>
                {canEdit && (
                  <TableHead className="w-12">
                    <span className="sr-only">Take back</span>
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {direct.map((grant) => (
                <TableRow key={grant.id}>
                  <TableCell className="font-mono text-sm">
                    {grant.permission}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1">
                      <ScopeRulePill rule={grant.scope_rule} />
                      {grant.ig && (
                        <span className="text-xs text-muted-foreground">
                          {grant.ig.name}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="max-w-64 text-sm">
                    {grant.reason}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm">
                    {grant.expired ? (
                      <LinkStatePill state="expired" />
                    ) : grant.expires_at ? (
                      formatShortDate(grant.expires_at)
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="text-sm">
                    {grant.created_by?.full_name ?? "—"}
                  </TableCell>
                  {canEdit && (
                    <TableCell>
                      <Button
                        variant="plain-destructive"
                        size="icon-sm"
                        aria-label={`Take ${grant.permission} back`}
                        onClick={() => setGrantToTake(grant)}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </SectionCard>

      <SectionCard title={`Everything ${user.full_name} can do`}>
        <EffectiveTable effective={effective} />
      </SectionCard>

      <AssignRoleDialog
        open={assigning}
        onOpenChange={setAssigning}
        person={user}
      />
      <DirectGrantDialog
        open={granting}
        onOpenChange={setGranting}
        person={user}
      />
      <ConfirmDialog
        open={!!linkToRevoke}
        onOpenChange={(open) => !open && setLinkToRevoke(null)}
        title={`Take ${linkToRevoke?.role.title ?? "the role"} back?`}
        description={`${user.full_name} loses what this role gives, at once. It can be undone from the audit log.`}
        confirmLabel="Take back"
        isPending={revoke.isPending}
        onConfirm={() =>
          linkToRevoke &&
          revoke.mutate(
            { roleId: linkToRevoke.role.id, linkId: linkToRevoke.link_id },
            { onSettled: () => setLinkToRevoke(null) },
          )
        }
      />
      <ConfirmDialog
        open={!!grantToTake}
        onOpenChange={(open) => !open && setGrantToTake(null)}
        title={`Take ${grantToTake?.permission ?? "the permission"} back?`}
        description={`${user.full_name} loses this permission unless a role also gives it.`}
        confirmLabel="Take back"
        isPending={take.isPending}
        onConfirm={() =>
          grantToTake &&
          take.mutate(grantToTake.id, { onSettled: () => setGrantToTake(null) })
        }
      />
    </div>
  );
}
