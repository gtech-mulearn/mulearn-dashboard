import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface InternPageHeaderProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: LucideIcon;
  /** Tailwind classes for the icon tile, e.g. "bg-warning/10 text-warning". */
  iconTone?: string;
  /** Small label above the title. */
  eyebrow?: React.ReactNode;
  /** Right-hand slot (status, count, actions). */
  children?: React.ReactNode;
  className?: string;
  "data-tour-id"?: string;
}

/** Shared title block for the intern sub-pages, so they all read the same. */
export function InternPageHeader({
  title,
  description,
  icon: Icon,
  iconTone = "bg-brand-blue/10 text-brand-blue",
  eyebrow,
  children,
  className,
  "data-tour-id": tourId,
}: InternPageHeaderProps) {
  return (
    <header
      data-tour-id={tourId}
      className={cn(
        "flex flex-col gap-4 border-b border-border/60 pb-5 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-4">
        {Icon && (
          <div
            className={cn(
              "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl",
              iconTone,
            )}
          >
            <Icon className="h-6 w-6" aria-hidden="true" />
          </div>
        )}
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {eyebrow}
            </p>
          )}
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {title}
          </h1>
          {description && (
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          )}
        </div>
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </header>
  );
}
