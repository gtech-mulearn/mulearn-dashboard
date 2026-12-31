import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "../lib/format";
import type { SubmissionStatus, TimelineEntry } from "../schemas";
import { StatusBadge } from "./status-badge";

export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>History</CardTitle>
      </CardHeader>
      <CardContent>
        {entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">Not submitted yet.</p>
        ) : (
          <ol className="space-y-4 border-l border-border pl-4">
            {entries.map((entry) => (
              <li
                key={`${entry.created_at}-${entry.status}`}
                className="space-y-1"
              >
                {entry.status && (
                  <StatusBadge status={entry.status as SubmissionStatus} />
                )}
                <p className="text-xs text-muted-foreground">
                  {entry.created_by?.full_name ?? "Unknown user"} ·{" "}
                  {formatDateTime(entry.created_at)}
                </p>
                {entry.note && (
                  <p className="whitespace-pre-wrap break-words text-sm">
                    {entry.note}
                  </p>
                )}
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
