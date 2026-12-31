"use client";

import { AlertTriangle, Info } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { QueryErrorState } from "@/components/ui/query-error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useReview } from "../hooks";
import { TYPE_INFO } from "../lib/labels";
import type { ReviewAction } from "../schemas";
import { BackLink } from "./back-link";
import { ReviewDialog } from "./review-dialog";
import { REVIEW_BASE } from "./review-nav";
import { StatusBadge } from "./status-badge";
import { SubmissionDetails } from "./submission-details";
import { Timeline } from "./timeline";

const DUPLICATE_REASONS: Record<string, string> = {
  SAME_TITLE: "same title",
  OVERLAPPING_DATES_SAME_IG: "same dates and interest group",
};

export function ReviewDetailView({ id }: { id: string }) {
  const { data: submission, isLoading, error, refetch } = useReview(id);
  const [action, setAction] = useState<ReviewAction | null>(null);
  const back = <BackLink href={REVIEW_BASE}>Back to submissions</BackLink>;

  if (isLoading) return <Skeleton className="h-96 w-full rounded-xl" />;
  if (!submission) {
    return (
      <div className="space-y-4">
        {back}
        <QueryErrorState
          title="Couldn't load this submission"
          error={error}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const { allowed_actions: allowed, duplicate_warnings: duplicates } =
    submission;
  const type = TYPE_INFO[submission.submission_type];

  return (
    <div className="space-y-6">
      {back}
      <PageHeader
        title={submission.title}
        action={
          <div className="flex flex-wrap gap-2">
            {allowed.reject && (
              <Button variant="outline" onClick={() => setAction("reject")}>
                Reject
              </Button>
            )}
            {allowed.request_changes && (
              <Button
                variant="outline"
                onClick={() => setAction("request-changes")}
              >
                Request changes
              </Button>
            )}
            {allowed.approve && (
              <Button onClick={() => setAction("approve")}>Approve</Button>
            )}
            {allowed.revoke && (
              <Button variant="destructive" onClick={() => setAction("revoke")}>
                Revoke approval
              </Button>
            )}
          </div>
        }
      />
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">
          {submission.campus.title}
        </span>
        · {type.label} ({submission.points ?? type.points} points)
        <StatusBadge status={submission.status} />
      </div>

      {!submission.can_review && (
        <Alert>
          <Info />
          <AlertTitle>This is your own campus</AlertTitle>
          <AlertDescription>Another reviewer has to decide.</AlertDescription>
        </Alert>
      )}

      {duplicates.length > 0 && (
        <Alert>
          <AlertTriangle />
          <AlertTitle>This may be the same work as</AlertTitle>
          <AlertDescription>
            <ul className="space-y-1">
              {duplicates.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`${REVIEW_BASE}/${d.id}`}
                    className="font-medium text-foreground hover:underline"
                  >
                    {d.title}
                  </Link>
                  ({DUPLICATE_REASONS[d.reason] ?? d.reason})
                  <StatusBadge status={d.status} />
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[2fr_1fr]">
        <SubmissionDetails submission={submission} />
        <Timeline entries={submission.timeline} />
      </div>

      {action && (
        <ReviewDialog
          submissionId={id}
          action={action}
          onClose={() => setAction(null)}
        />
      )}
    </div>
  );
}
