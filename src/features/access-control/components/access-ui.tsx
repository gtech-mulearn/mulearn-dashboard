/**
 * Small pieces every access screen shares: pills, a person cell, filter
 * chips, the read-only note and the section card.
 *
 * 📍 src/features/access-control/components/access-ui.tsx
 */

import {
  AlertTriangle,
  Globe,
  Info,
  Lock,
  Sparkles,
  Tag,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  roleKindLabel,
  scopeKindLabel,
  scopeRuleLabel,
  scopeText,
} from "../lib/labels";
import type { Pagination, Person, Scope } from "../schemas/access.schema";

const PILL = "gap-1 whitespace-nowrap font-medium";

export function RoleKindPill({ kind }: { kind: string }) {
  const icon =
    kind === "system" ? (
      <Lock className="size-3" aria-hidden />
    ) : kind === "label" ? (
      <Tag className="size-3" aria-hidden />
    ) : (
      <Sparkles className="size-3" aria-hidden />
    );
  return (
    <Badge
      variant={
        kind === "system"
          ? "secondary"
          : kind === "label"
            ? "outline"
            : "default"
      }
      className={PILL}
    >
      {icon}
      {roleKindLabel(kind)}
    </Badge>
  );
}

export function ScopeKindPill({ kind }: { kind: string }) {
  return (
    <Badge variant="outline" className={PILL}>
      {scopeKindLabel(kind)}
    </Badge>
  );
}

export function ScopeRulePill({ rule }: { rule: string }) {
  return (
    <Badge variant="outline" className={PILL}>
      {rule === "everywhere" && <Globe className="size-3" aria-hidden />}
      {scopeRuleLabel(rule)}
    </Badge>
  );
}

export function ScopePill({ scope }: { scope: Scope | null }) {
  return (
    <Badge variant="secondary" className={PILL}>
      {scope === "everywhere" ? (
        <Globe className="size-3" aria-hidden />
      ) : (
        <Users className="size-3" aria-hidden />
      )}
      {scopeText(scope)}
    </Badge>
  );
}

export function SensitivePill() {
  return (
    <Badge variant="warning" className={PILL}>
      <AlertTriangle className="size-3" aria-hidden />
      Sensitive
    </Badge>
  );
}

const STATE_VARIANT: Record<
  string,
  "success" | "warning" | "secondary" | "destructive"
> = {
  held: "success",
  pending: "warning",
  inactive: "secondary",
  expired: "secondary",
  revoked: "destructive",
};

const STATE_LABEL: Record<string, string> = {
  held: "Held",
  pending: "Waiting",
  inactive: "Inactive",
  expired: "Expired",
  revoked: "Taken back",
};

export function LinkStatePill({ state }: { state: string }) {
  return (
    <Badge variant={STATE_VARIANT[state] ?? "secondary"} className={PILL}>
      {STATE_LABEL[state] ?? state}
    </Badge>
  );
}

export function PersonCell({ person }: { person: Person | null }) {
  if (!person) return <span className="text-muted-foreground">—</span>;
  return (
    <div className="min-w-0">
      <p className="truncate font-medium text-foreground">{person.full_name}</p>
      <p className="truncate font-mono text-xs text-muted-foreground">
        {person.muid}
      </p>
    </div>
  );
}

export interface ChipOption {
  value: string;
  label: string;
}

/** A row of single-choice filter chips; the chosen one is filled. */
export function FilterChips({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly ChipOption[];
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  return (
    <fieldset className="flex flex-wrap gap-2">
      <legend className="sr-only">{label}</legend>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
              active
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-card text-foreground hover:bg-muted",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </fieldset>
  );
}

export function InfoNote({ children }: { children: ReactNode }) {
  return (
    <div
      role="note"
      className="flex gap-2 rounded-xl border border-brand-blue/20 bg-brand-blue/5 px-4 py-3 text-sm text-foreground"
    >
      <Info className="mt-0.5 size-4 shrink-0 text-brand-blue" aria-hidden />
      <div>{children}</div>
    </div>
  );
}

export function SectionCard({
  title,
  action,
  children,
  className,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-xl border bg-card", className)}>
      {(title || action) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
          {title && (
            <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          )}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

/** Previous / next for a paged list; pages count from 1, as the API's do. */
export function Pager({
  pagination,
  pageIndex,
  onPage,
}: {
  pagination: Pagination | undefined;
  pageIndex: number;
  onPage: (page: number) => void;
}) {
  if (!pagination) return null;
  const total = pagination.totalPages ?? 1;
  return (
    <div className="flex items-center justify-between gap-3 border-t px-4 py-3 text-xs text-muted-foreground">
      <span>
        {pagination.count ?? 0} in all · page {pageIndex} of{" "}
        {Math.max(total, 1)}
      </span>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={!pagination.isPrev}
          onClick={() => onPage(pageIndex - 1)}
        >
          Previous
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={!pagination.isNext}
          onClick={() => onPage(pageIndex + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}

/** A field's error, read out when it appears. */
export function FieldError({ text }: { text: string }) {
  return (
    <p role="alert" className="text-xs font-medium text-destructive">
      {text}
    </p>
  );
}

/** Loading rows for a table or list. */
export function LoadingRows({ rows = 5 }: { rows?: number }) {
  return (
    <div
      className="space-y-2 p-4"
      role="status"
      aria-busy="true"
      aria-label="Loading"
    >
      {Array.from({ length: rows }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
        <Skeleton key={i} className="h-10" />
      ))}
    </div>
  );
}
