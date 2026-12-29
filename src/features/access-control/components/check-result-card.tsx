/**
 * The answer to "can this person do this?", with the grants that decide it.
 *
 * 📍 src/features/access-control/components/check-result-card.tsx
 */

import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { scopeText } from "../lib/labels";
import type { CheckResult } from "../schemas/access.schema";

export function CheckResultCard({ result }: { result: CheckResult }) {
  const { allowed, user, permission, ig } = result;
  const place = ig ? ` in ${ig.name}` : "";
  return (
    <section
      aria-live="polite"
      className={cn(
        "flex gap-4 rounded-2xl border p-5",
        allowed
          ? "border-success/30 bg-success/10"
          : "border-destructive/30 bg-destructive/10",
      )}
    >
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-full text-white",
          allowed ? "bg-success" : "bg-destructive",
        )}
        aria-hidden
      >
        {allowed ? <Check className="size-5" /> : <X className="size-5" />}
      </span>
      <div className="min-w-0 space-y-2">
        <h2
          className={cn(
            "text-xl font-bold",
            allowed ? "text-success" : "text-destructive",
          )}
        >
          {allowed ? "Allowed" : "Not allowed"}
        </h2>
        <p className="text-sm">
          {user.full_name} {allowed ? "can use" : "can't use"}{" "}
          <code className="font-mono">{permission}</code>
          {place}.
          {allowed && result.scope && (
            <> They hold it: {scopeText(result.scope)}.</>
          )}
        </p>
        {result.because.length > 0 ? (
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {result.because.map((because) =>
              "role" in because ? (
                <li key={`l-${because.link_id}`}>
                  Because they hold <strong>{because.role.title}</strong>.
                </li>
              ) : (
                <li key={`d-${because.direct}`}>
                  Because it was given to them directly.
                </li>
              ),
            )}
          </ul>
        ) : (
          !allowed && (
            <p className="text-sm text-muted-foreground">
              No role they hold and no direct grant gives it
              {ig ? " there" : ""}.
            </p>
          )
        )}
      </div>
    </section>
  );
}
