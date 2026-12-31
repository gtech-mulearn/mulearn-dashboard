"use client";

import { AlertCircle, MessageSquareWarning } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PageHeader } from "@/components/ui/page-header";
import { QueryErrorState } from "@/components/ui/query-error-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useDeleteSubmission,
  useSubmission,
  useSubmissionTimeline,
  useSubmitSubmission,
} from "../hooks";
import { type FieldError, getFieldErrors } from "../lib/field-errors";
import { fieldLabel, TYPE_INFO } from "../lib/labels";
import { BackLink } from "./back-link";
import { StatusBadge } from "./status-badge";
import { SubmissionDetails } from "./submission-details";
import { LEAD_BASE } from "./submissions-view";
import { Timeline } from "./timeline";

export function SubmissionDetailView({ id }: { id: string }) {
  const router = useRouter();
  const { data: submission, isLoading, error, refetch } = useSubmission(id);
  const timeline = useSubmissionTimeline(id);
  const submit = useSubmitSubmission(id);
  const remove = useDeleteSubmission();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [problems, setProblems] = useState<FieldError[]>([]);

  const back = <BackLink href={LEAD_BASE}>Back to Campus Score</BackLink>;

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

  const {
    allowed_actions: allowed,
    latest_review: review,
    status,
  } = submission;
  // The note outlives a resubmit, so only show it while it still applies.
  const showNote =
    !!review.note &&
    ["CHANGES_REQUESTED", "REJECTED", "REVOKED"].includes(status);

  return (
    <div className="space-y-6">
      {back}
      <PageHeader
        title={submission.title}
        action={
          <div className="flex flex-wrap gap-2">
            {allowed.delete && (
              <Button variant="outline" onClick={() => setConfirmDelete(true)}>
                Delete
              </Button>
            )}
            {allowed.edit && (
              <Button variant="outline" asChild>
                <Link href={`${LEAD_BASE}/${id}/edit`}>Edit</Link>
              </Button>
            )}
            {allowed.submit && (
              <Button
                disabled={submit.isPending}
                onClick={() => {
                  setProblems([]);
                  submit.mutate(undefined, {
                    onError: (e) => setProblems(getFieldErrors(e)),
                  });
                }}
              >
                {submit.isPending ? "Submitting…" : "Submit for review"}
              </Button>
            )}
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        {TYPE_INFO[submission.submission_type].label}
        <StatusBadge status={status} />
        {submission.points !== null && `${submission.points} points`}
      </div>

      {problems.length > 0 && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Fix these before you submit</AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-4">
              {problems.map((p) => (
                <li key={p.path}>
                  {fieldLabel(p.path)}: {p.message}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {showNote && (
        <Alert>
          <MessageSquareWarning />
          <AlertTitle>
            Note from {review.reviewed_by?.full_name ?? "the reviewer"}
          </AlertTitle>
          <AlertDescription className="whitespace-pre-wrap break-words">
            {review.note}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[2fr_1fr]">
        <SubmissionDetails submission={submission} />
        {timeline.data ? (
          <Timeline entries={timeline.data} />
        ) : timeline.isError ? (
          <QueryErrorState
            title="Couldn't load the history"
            error={timeline.error}
            onRetry={() => timeline.refetch()}
          />
        ) : (
          <Skeleton className="h-40 w-full rounded-xl" />
        )}
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this draft?"
        description="This can't be undone. Anything it was linked to becomes available again."
        isPending={remove.isPending}
        onConfirm={() =>
          remove.mutate(id, {
            onSuccess: () => router.replace(LEAD_BASE),
            onError: () => setConfirmDelete(false),
          })
        }
      />
    </div>
  );
}
