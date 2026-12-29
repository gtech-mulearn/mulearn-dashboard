"use client";

/**
 * Roles: every role, filtered by kind and searched by name or key.
 *
 * 📍 src/features/access-control/components/roles-list.tsx
 */

import { ChevronRight, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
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
import { useCanEdit, useRoles } from "../hooks/use-access-queries";
import {
  filterRoles,
  type RoleFilter,
  roleFilterOptions,
} from "../lib/role-filter";
import { ACCESS_BASE, AccessHeader } from "./access-shell";
import {
  FilterChips,
  LoadingRows,
  RoleKindPill,
  ScopeKindPill,
  SectionCard,
} from "./access-ui";
import { CreateRoleDialog } from "./create-role-dialog";

export function RolesList() {
  const roles = useRoles();
  const canEdit = useCanEdit();
  const [filter, setFilter] = useState<RoleFilter>("all");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);

  const all = roles.data ?? [];
  const shown = filterRoles(all, filter, query);

  return (
    <div className="space-y-6">
      <AccessHeader
        title="Roles"
        description="A role is a set of permissions. System roles come with μLearn and keep their key; access roles are ones Admins made; labels say who someone is and grant nothing."
        action={
          canEdit && (
            <Button onClick={() => setCreating(true)}>
              <Plus className="size-4" aria-hidden /> Create role
            </Button>
          )
        }
      />

      <SectionCard>
        <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center md:justify-between">
          <FilterChips
            label="Role kind"
            options={roleFilterOptions(all)}
            value={filter}
            onChange={(value) => setFilter(value as RoleFilter)}
          />
          <div className="relative md:w-72">
            <Search
              className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              aria-label="Search roles"
              placeholder="Search roles"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {roles.isLoading ? (
          <LoadingRows />
        ) : roles.isError ? (
          <QueryErrorState
            title="Couldn't load the roles."
            error={roles.error}
            onRetry={() => roles.refetch()}
          />
        ) : shown.length === 0 ? (
          <StateDisplay
            variant="no-results"
            title="No roles match."
            description="Try another name, or clear the filter."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Role</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Given at</TableHead>
                <TableHead className="text-right">Permissions</TableHead>
                <TableHead className="text-right">People</TableHead>
                <TableHead className="w-8">
                  <span className="sr-only">Open</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((role) => (
                <TableRow key={role.id} className="relative">
                  <TableCell>
                    <Link
                      href={`${ACCESS_BASE}/roles/${role.id}`}
                      className="font-medium text-foreground after:absolute after:inset-0 hover:underline"
                    >
                      {role.title}
                    </Link>
                    <p className="font-mono text-xs text-muted-foreground">
                      {role.key ?? "—"}
                    </p>
                  </TableCell>
                  <TableCell>
                    <RoleKindPill kind={role.kind} />
                  </TableCell>
                  <TableCell>
                    {role.kind === "label" ? (
                      <span className="text-sm text-muted-foreground">
                        Grants nothing
                      </span>
                    ) : (
                      <ScopeKindPill kind={role.scope_kind} />
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {role.kind === "label" ? "None" : role.grants}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {role.holders.toLocaleString("en-IN")}
                  </TableCell>
                  <TableCell>
                    <ChevronRight
                      className="size-4 text-muted-foreground"
                      aria-hidden
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {!roles.isLoading && !roles.isError && (
          <p className="border-t px-4 py-3 text-xs text-muted-foreground">
            {shown.length} of {all.length} roles
          </p>
        )}
      </SectionCard>

      <CreateRoleDialog open={creating} onOpenChange={setCreating} />
    </div>
  );
}
