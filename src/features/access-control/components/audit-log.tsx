"use client";

/**
 * Audit log: every change to roles and access, newest first.
 *
 * 📍 src/features/access-control/components/audit-log.tsx
 */

import { useState } from "react";
import { AUDIT_ACTIONS } from "../lib/describe-audit";
import { AccessHeader } from "./access-shell";
import { FilterChips, SectionCard } from "./access-ui";
import { AuditTable } from "./audit-table";

const FILTERS = [{ value: "", label: "All" }, ...AUDIT_ACTIONS];

export function AuditLog() {
  const [action, setAction] = useState("");
  return (
    <div className="space-y-6">
      <AccessHeader
        title="Audit log"
        description="Every change to roles and access: who made it, what it changed, and a way to undo it while nothing has changed since."
      />
      <SectionCard>
        <div className="border-b p-4">
          <FilterChips
            label="What happened"
            options={FILTERS}
            value={action}
            onChange={setAction}
          />
        </div>
        {/* A new filter starts again from the first page. */}
        <AuditTable
          key={action}
          action={action || undefined}
          emptyText={action ? "No changes of this kind." : "No changes yet."}
        />
      </SectionCard>
    </div>
  );
}
