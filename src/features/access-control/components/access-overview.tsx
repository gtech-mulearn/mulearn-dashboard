"use client";

/**
 * Access control overview: the check, the numbers, the latest changes, and
 * how access works.
 *
 * 📍 src/features/access-control/components/access-overview.tsx
 */

import { ArrowRight, Plus, UserPlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAudit, useCanEdit, useRoles } from "../hooks/use-access-queries";
import { actorName, describeAudit } from "../lib/describe-audit";
import { relativeTime } from "../lib/labels";
import type { Role } from "../schemas/access.schema";
import { ACCESS_BASE, AccessHeader } from "./access-shell";
import { LoadingRows, SectionCard } from "./access-ui";
import { AssignRoleDialog } from "./assign-role-dialog";
import { CreateRoleDialog } from "./create-role-dialog";

export interface RoleStats {
  roles: number;
  system: number;
  access: number;
  labels: number;
  /** Held links of roles that grant something (labels left out). */
  held: number;
  grants: number;
}

export function roleStats(roles: readonly Role[]): RoleStats {
  const granting = roles.filter((r) => r.kind !== "label");
  return {
    roles: roles.length,
    system: roles.filter((r) => r.kind === "system").length,
    access: roles.filter((r) => r.kind === "access").length,
    labels: roles.filter((r) => r.kind === "label").length,
    held: granting.reduce((n, r) => n + r.holders, 0),
    grants: granting.reduce((n, r) => n + r.grants, 0),
  };
}

function Tile({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-3xl font-bold tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

const HOW = [
  {
    title: "Permissions come from code",
    text: "Each is something the backend checks, like location.edit. Developers add them; nobody invents one here.",
  },
  {
    title: "Roles bundle permissions",
    text: "System roles keep their key for good, so boards, ranks and the bot never break. Access roles are yours to shape.",
  },
  {
    title: "A role is given at a place",
    text: "A campus role works at the holder's campus, an interest group role in its group. Everywhere roles work everywhere.",
  },
];

export function AccessOverview() {
  const roles = useRoles();
  const recent = useAudit({ pageIndex: 1, perPage: 6 });
  const canEdit = useCanEdit();
  const [creating, setCreating] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const stats = roleStats(roles.data ?? []);
  const n = (value: number) => value.toLocaleString("en-IN");

  return (
    <div className="space-y-8">
      <AccessHeader
        eyebrow="Management"
        title="Access control"
        description="Who can do what, where, and why."
        action={
          canEdit && (
            <>
              <Button variant="secondary" onClick={() => setCreating(true)}>
                <Plus className="size-4" aria-hidden /> Create role
              </Button>
              <Button onClick={() => setAssigning(true)}>
                <UserPlus className="size-4" aria-hidden /> Give role
              </Button>
            </>
          )
        }
      />

      <section className="relative overflow-hidden rounded-3xl bg-brand-blue p-6 text-primary-foreground sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
          Access check
        </p>
        <h2 className="mt-2 text-2xl font-bold sm:text-3xl">
          Why can or can't someone do something?
        </h2>
        <p className="mt-2 max-w-xl text-sm opacity-90">
          Pick a person and a permission. You'll see the role or grant that
          decides it.
        </p>
        <Link
          href={`${ACCESS_BASE}/check`}
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90"
        >
          Check access <ArrowRight className="size-4" aria-hidden />
        </Link>
      </section>

      {roles.isLoading ? (
        <LoadingRows rows={1} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Tile
            label="Roles"
            value={n(stats.roles)}
            note={`${stats.system} system · ${stats.access} access · ${stats.labels} labels`}
          />
          <Tile
            label="Roles held"
            value={n(stats.held)}
            note="Held links of roles that grant something"
          />
          <Tile
            label="Grants"
            value={n(stats.grants)}
            note="Permissions given through roles"
          />
        </div>
      )}

      <SectionCard
        title="Recent changes"
        action={
          <Link
            href={`${ACCESS_BASE}/audit`}
            className="text-sm font-semibold text-brand-blue hover:underline"
          >
            Audit log
          </Link>
        }
      >
        {recent.isLoading ? (
          <LoadingRows rows={3} />
        ) : (recent.data?.data ?? []).length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">
            {recent.isError
              ? "Couldn't load the latest changes."
              : "No changes yet."}
          </p>
        ) : (
          <ul className="divide-y">
            {(recent.data?.data ?? []).map((entry) => (
              <li key={entry.id} className="px-4 py-3">
                <p className="text-sm font-medium">{describeAudit(entry)}</p>
                <p className="text-xs text-muted-foreground">
                  {actorName(entry)} · {relativeTime(entry.created_at)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">How access works</h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {HOW.map((step, i) => (
            <li key={step.title} className="rounded-xl border bg-card p-5">
              <span className="flex size-7 items-center justify-center rounded-full bg-foreground text-xs font-bold text-background">
                {i + 1}
              </span>
              <h3 className="mt-3 font-semibold">{step.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <CreateRoleDialog open={creating} onOpenChange={setCreating} />
      <AssignRoleDialog open={assigning} onOpenChange={setAssigning} />
    </div>
  );
}
