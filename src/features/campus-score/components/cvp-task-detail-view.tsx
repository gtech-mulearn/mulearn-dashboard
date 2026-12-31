"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PageHeader } from "@/components/ui/page-header";
import { QueryErrorState } from "@/components/ui/query-error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useCvpTask, useDeleteCvpTask } from "../hooks";
import { formatDate, formatDateTime } from "../lib/format";
import { BackLink } from "./back-link";
import { CvpTaskDialog } from "./cvp-task-dialog";
import { REVIEW_BASE } from "./review-nav";
import { CvpStatusBadge, StatusBadge } from "./status-badge";

const LIST = `${REVIEW_BASE}/cvp-tasks`;

export function CvpTaskDetailView({ id }: { id: string }) {
  const router = useRouter();
  const { data: task, isLoading, error, refetch } = useCvpTask(id);
  const remove = useDeleteCvpTask();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const back = <BackLink href={LIST}>Back to volunteer tasks</BackLink>;

  if (isLoading) return <Skeleton className="h-96 w-full rounded-xl" />;
  if (!task) {
    return (
      <div className="space-y-4">
        {back}
        <QueryErrorState
          title="Couldn't load this task"
          error={error}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {back}
      <PageHeader
        title={task.title}
        action={
          <div className="flex gap-2">
            {/* The API refuses once a campus has submitted, even if revoked. */}
            {task.campuses.length === 0 && (
              <Button variant="outline" onClick={() => setConfirmDelete(true)}>
                Delete
              </Button>
            )}
            <Button onClick={() => setEditing(true)}>Edit</Button>
          </div>
        }
      />
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        {formatDate(task.start_date)} to {formatDate(task.end_date)}
        <CvpStatusBadge status={task.status} />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>What to do</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 whitespace-pre-wrap break-words text-sm">
            <p>{task.description}</p>
            <div>
              <h3 className="text-xs text-muted-foreground">
                What campuses must hand in
              </h3>
              <p>{task.deliverables}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              Submissions ({task.submission_count}), campuses approved (
              {task.approved_campus_count})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {task.campuses.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No campus has submitted for this task yet.
              </p>
            ) : (
              <ul className="max-h-96 divide-y divide-border overflow-y-auto">
                {task.campuses.map((row) => (
                  <li
                    key={row.submission_id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`${REVIEW_BASE}/${row.submission_id}`}
                        className="text-sm font-medium hover:underline"
                      >
                        {row.campus.title}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        Updated {formatDateTime(row.updated_at)}
                      </p>
                    </div>
                    <StatusBadge status={row.status} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {editing && (
        <CvpTaskDialog task={task} onClose={() => setEditing(false)} />
      )}
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this task?"
        description="This can't be undone. A campus with a draft for it won't be able to submit."
        isPending={remove.isPending}
        onConfirm={() =>
          remove.mutate(id, {
            onSuccess: () => router.replace(LIST),
            onError: () => setConfirmDelete(false),
          })
        }
      />
    </div>
  );
}
