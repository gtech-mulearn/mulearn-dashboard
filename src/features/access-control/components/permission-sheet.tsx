"use client";

/**
 * One permission: the roles that grant it and the people given it directly.
 *
 * 📍 src/features/access-control/components/permission-sheet.tsx
 */

import Link from "next/link";
import { QueryErrorState } from "@/components/ui/query-error-state";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatShortDate } from "@/lib/datetime";
import { usePermission } from "../hooks/use-access-queries";
import { areaLabel } from "../lib/labels";
import type { Bundle } from "../schemas/access.schema";
import { ACCESS_BASE } from "./access-shell";
import { LoadingRows, ScopeRulePill, SensitivePill } from "./access-ui";

export function PermissionSheet({
  name,
  bundles,
  onClose,
}: {
  name: string | null;
  bundles: readonly Bundle[];
  onClose: () => void;
}) {
  const detail = usePermission(name);
  const inBundles = bundles.filter((b) => name && b.actions.includes(name));

  return (
    <Sheet open={!!name} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle className="font-mono">{name}</SheetTitle>
          <SheetDescription>
            {detail.data
              ? `${detail.data.permission.label} · ${areaLabel(detail.data.permission.area)}`
              : "Who holds this permission"}
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-6 px-4 pb-6">
          {detail.isLoading ? (
            <LoadingRows rows={4} />
          ) : detail.isError || !detail.data ? (
            <QueryErrorState
              title="Couldn't load this permission."
              error={detail.error}
              onRetry={() => detail.refetch()}
            />
          ) : (
            <>
              {detail.data.permission.sensitive && (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <SensitivePill /> Given everywhere only, to unscoped roles.
                </p>
              )}
              {inBundles.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  Part of {inBundles.map((b) => b.label).join(", ")}.
                </p>
              )}
              <section className="space-y-2">
                <h3 className="text-sm font-semibold">Roles that grant it</h3>
                {detail.data.roles.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No role grants it.
                  </p>
                ) : (
                  <ul className="divide-y rounded-lg border">
                    {detail.data.roles.map((row) => (
                      <li
                        key={row.role.id}
                        className="flex items-center justify-between gap-3 px-3 py-2"
                      >
                        <Link
                          href={`${ACCESS_BASE}/roles/${row.role.id}`}
                          className="font-medium hover:underline"
                        >
                          {row.role.title}
                        </Link>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <ScopeRulePill rule={row.scope_rule} />
                          {row.holders.toLocaleString("en-IN")}{" "}
                          {row.holders === 1 ? "person" : "people"}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section className="space-y-2">
                <h3 className="text-sm font-semibold">Given directly</h3>
                {detail.data.direct.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nobody.</p>
                ) : (
                  <ul className="divide-y rounded-lg border">
                    {detail.data.direct.map((grant) => (
                      <li key={grant.id} className="space-y-1 px-3 py-2">
                        <div className="flex items-center justify-between gap-3">
                          <Link
                            href={`${ACCESS_BASE}/people?user=${encodeURIComponent(grant.user.id)}`}
                            className="font-medium hover:underline"
                          >
                            {grant.user.full_name}
                          </Link>
                          <ScopeRulePill rule={grant.scope_rule} />
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {grant.ig ? `${grant.ig.name} · ` : ""}
                          {grant.reason}
                          {grant.expires_at
                            ? ` · until ${formatShortDate(grant.expires_at)}`
                            : ""}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
