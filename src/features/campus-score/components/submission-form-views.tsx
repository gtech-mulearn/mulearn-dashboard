"use client";

import { MessageSquareWarning } from "lucide-react";
import Link from "next/link";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { QueryErrorState } from "@/components/ui/query-error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { StateDisplay } from "@/components/ui/state-display";
import { useSubmission } from "../hooks";
import { TYPE_INFO } from "../lib/labels";
import { SUBMISSION_TYPES, type SubmissionType } from "../schemas";
import { BackLink } from "./back-link";
import { SubmissionForm } from "./submission-form";
import { LEAD_BASE } from "./submissions-view";

/** Step 1 picks the type (it can't change later), step 2 is the form. */
export function NewSubmissionView({ type }: { type?: SubmissionType }) {
  if (type) {
    return (
      <div className="space-y-6">
        <BackLink href={`${LEAD_BASE}/new`}>Choose another type</BackLink>
        <PageHeader
          title={`New ${TYPE_INFO[type].label.toLowerCase()} submission`}
          description={TYPE_INFO[type].description}
        />
        <SubmissionForm key={type} type={type} />
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <BackLink href={LEAD_BASE}>Back to Campus Score</BackLink>
      <PageHeader
        title="New submission"
        description="What did your campus do? You can't change the type later."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {SUBMISSION_TYPES.map((value) => (
          <Link
            key={value}
            href={`${LEAD_BASE}/new?type=${value}`}
            className="rounded-xl border bg-card p-5 shadow-sm transition-all hover:shadow-md hover:ring-2 hover:ring-primary/20"
          >
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-semibold">{TYPE_INFO[value].label}</h2>
              <span className="whitespace-nowrap text-sm font-semibold text-primary">
                {TYPE_INFO[value].points} points
              </span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {TYPE_INFO[value].description}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function EditSubmissionView({ id }: { id: string }) {
  const { data: submission, isLoading, error, refetch } = useSubmission(id);
  const back = (
    <BackLink href={`${LEAD_BASE}/${id}`}>Back to submission</BackLink>
  );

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
  if (!submission.allowed_actions.edit) {
    return (
      <StateDisplay
        variant="no-tasks"
        title="This submission can't be edited now"
        description="It is waiting for review or already decided."
        action={
          <Button asChild variant="outline">
            <Link href={`${LEAD_BASE}/${id}`}>Open submission</Link>
          </Button>
        }
      />
    );
  }

  const note = submission.latest_review.note;
  return (
    <div className="space-y-6">
      {back}
      <PageHeader
        title={submission.title}
        description={TYPE_INFO[submission.submission_type].label}
      />
      {note && (
        <Alert>
          <MessageSquareWarning />
          <AlertTitle>What the reviewer asked for</AlertTitle>
          <AlertDescription className="whitespace-pre-wrap break-words">
            {note}
          </AlertDescription>
        </Alert>
      )}
      <SubmissionForm
        type={submission.submission_type}
        submission={submission}
      />
    </div>
  );
}
