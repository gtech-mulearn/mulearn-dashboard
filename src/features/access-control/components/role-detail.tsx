"use client";

/**
 * One role: its permissions, people, settings and history, beside a card
 * about the role.
 *
 * 📍 src/features/access-control/components/role-detail.tsx
 */

import { ArrowLeft, Lock, UserPlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { QueryErrorState } from "@/components/ui/query-error-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useCanEdit,
  useCatalogue,
  useHoldsEverywhere,
  useRole,
} from "../hooks/use-access-queries";
import { relativeTime, roleKindLabel, scopeKindLabel } from "../lib/labels";
import { canHandOut } from "../lib/role-rules";
import type { Role } from "../schemas/access.schema";
import { ACCESS_BASE } from "./access-shell";
import { LoadingRows, SectionCard } from "./access-ui";
import { AssignRoleDialog } from "./assign-role-dialog";
import { AuditTable } from "./audit-table";
import { RolePeopleTab } from "./role-people-tab";
import { RolePermissionsTab } from "./role-permissions-tab";
import { RoleSettingsTab } from "./role-settings-tab";

function About({
  role,
  canAssign,
  onAssign,
}: {
  role: Role;
  canAssign: boolean;
  onAssign: () => void;
}) {
  const rows: [string, string][] = [
    ["Key", role.key ?? "—"],
    ["Type", roleKindLabel(role.kind)],
    ["Given at", scopeKindLabel(role.scope_kind)],
    ["People", role.holders.toLocaleString("en-IN")],
    ["Permissions", role.kind === "label" ? "None" : String(role.grants)],
    ["Made", relativeTime(role.created_at)],
  ];
  return (
    <aside className="space-y-4">
      <SectionCard title="About this role">
        <dl className="space-y-2 p-4 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className={label === "Key" ? "font-mono" : "font-medium"}>
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </SectionCard>
      {role.locked && (
        <SectionCard title="Used as data">
          <p className="p-4 text-sm text-muted-foreground">
            Code, boards and the bot read this role by its key, so renaming it
            would change none of them. It can't be renamed or deleted.
          </p>
        </SectionCard>
      )}
      {canAssign && (
        <SectionCard title="Give this role">
          <div className="space-y-3 p-4">
            <p className="text-sm text-muted-foreground">
              Pick a person and, where the role needs one, the place it applies
              to.
            </p>
            <Button onClick={onAssign}>
              <UserPlus className="size-4" aria-hidden /> Give {role.title}
            </Button>
          </div>
        </SectionCard>
      )}
    </aside>
  );
}

export function RoleDetailView({ roleId }: { roleId: string }) {
  const detail = useRole(roleId);
  const catalogue = useCatalogue();
  const canEdit = useCanEdit();
  const canManageRoles = useHoldsEverywhere("role.manage");
  const [assigning, setAssigning] = useState(false);

  if (detail.isLoading || catalogue.isLoading) return <LoadingRows rows={8} />;
  if (detail.isError || catalogue.isError || !detail.data || !catalogue.data)
    return (
      <QueryErrorState
        title="Couldn't load this role."
        error={detail.error ?? catalogue.error}
        onRetry={() => {
          detail.refetch();
          catalogue.refetch();
        }}
      />
    );

  const { role } = detail.data;
  const canAssign = canEdit && canHandOut(role, canManageRoles);
  // A new key whenever the saved grants change, so the draft restarts.
  const grantsKey = detail.data.grants
    .map((g) => `${g.permission}:${g.scope_rule}`)
    .join("|");

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          href={`${ACCESS_BASE}/roles`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden /> Roles
        </Link>
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {roleKindLabel(role.kind)} role
        </p>
        <h1 className="text-3xl font-bold text-foreground">{role.title}</h1>
        <div className="flex flex-wrap items-center gap-2">
          {role.key && (
            <Badge variant="secondary" className="font-mono">
              {role.key}
            </Badge>
          )}
          {role.locked && (
            <Badge variant="outline" className="gap-1">
              <Lock className="size-3" aria-hidden /> Key is fixed
            </Badge>
          )}
          {role.read_only && <Badge variant="warning">Read-only</Badge>}
        </div>
        {role.description && (
          <p className="text-sm text-muted-foreground">{role.description}</p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <Tabs defaultValue="permissions" className="min-w-0">
          <TabsList variant="line">
            <TabsTrigger value="permissions">Permissions</TabsTrigger>
            <TabsTrigger value="people">People</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>
          <TabsContent value="permissions" className="pt-4">
            <RolePermissionsTab
              key={grantsKey}
              detail={detail.data}
              catalogue={catalogue.data}
              canEdit={canEdit}
            />
          </TabsContent>
          <TabsContent value="people" className="pt-4">
            <RolePeopleTab role={role} canChange={canAssign} />
          </TabsContent>
          <TabsContent value="settings" className="pt-4">
            <RoleSettingsTab role={role} canEdit={canEdit} />
          </TabsContent>
          <TabsContent value="history" className="pt-4">
            <SectionCard>
              <AuditTable role={role.id} />
            </SectionCard>
          </TabsContent>
        </Tabs>
        <About
          role={role}
          canAssign={canAssign}
          onAssign={() => setAssigning(true)}
        />
      </div>

      <AssignRoleDialog
        open={assigning}
        onOpenChange={setAssigning}
        role={role}
      />
    </div>
  );
}
