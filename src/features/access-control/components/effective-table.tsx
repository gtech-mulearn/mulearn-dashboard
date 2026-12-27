/**
 * Everything a person can do, and the role or direct grant behind each.
 *
 * 📍 src/features/access-control/components/effective-table.tsx
 */

import { StateDisplay } from "@/components/ui/state-display";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { becauseText } from "../lib/labels";
import type { Effective } from "../schemas/access.schema";
import { ScopePill } from "./access-ui";

export function EffectiveTable({ effective }: { effective: Effective[] }) {
  if (effective.length === 0)
    return (
      <StateDisplay
        variant="no-results"
        size="sm"
        title="No permissions."
        description="No role or direct grant gives this person anything."
      />
    );
  const sorted = [...effective].sort((a, b) =>
    a.permission.localeCompare(b.permission),
  );
  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Permission</TableHead>
            <TableHead>Where</TableHead>
            <TableHead>Because of</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((row) => (
            <TableRow key={row.permission}>
              <TableCell className="font-mono text-sm">
                {row.permission}
              </TableCell>
              <TableCell>
                <ScopePill scope={row.scope} />
              </TableCell>
              <TableCell className="text-sm">
                {[...new Set(row.because.map(becauseText))].join(", ") || "—"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="border-t px-4 py-3 text-xs text-muted-foreground">
        {sorted.length} {sorted.length === 1 ? "permission" : "permissions"}
      </p>
    </>
  );
}
