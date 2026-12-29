import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import type {
  TLateReasonStatus,
  TTaskAppraisal,
  TTaskKarmaFields,
  TTaskReviewFields,
} from "../types";
import { formatDateOnly } from "../utils/intern-helpers";
import { formatRating } from "../utils/task-karma";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 px-4 py-2.5 sm:flex-row sm:gap-4">
      <dt className="shrink-0 text-xs font-medium text-muted-foreground sm:w-32">
        {label}
      </dt>
      <dd className="min-w-0 whitespace-pre-wrap break-words text-xs font-semibold text-foreground">
        {children}
      </dd>
    </div>
  );
}

const LATE_DECISION_LABELS: Record<TLateReasonStatus, string> = {
  ACCEPTED: "Accepted, no karma taken off",
  NOT_ACCEPTED: "Not accepted, karma is reduced",
};

const formatDays = (days: number) => `${days} ${days === 1 ? "day" : "days"}`;

/** Deadlines may arrive as a date or a datetime. */
const formatDeadline = (value: string) => formatDateOnly(value.slice(0, 10));

/** Everything about a submission. Rows without a value are left out. */
export function TaskSubmissionSummary({
  task,
}: {
  task: TTaskKarmaFields &
    Partial<TTaskReviewFields> & {
      output_link?: string | null;
      deadline?: string | null;
      remark?: string | null;
    };
}) {
  return (
    <dl className="divide-y divide-border/20 rounded-xl border border-border/40 bg-background/40">
      {task.acceptance_criteria && (
        <Row label="Done looks like">{task.acceptance_criteria}</Row>
      )}
      <Row label="Submission">
        {task.output_link ? (
          <a
            href={task.output_link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-start gap-1 break-all text-brand-blue hover:underline"
          >
            <ExternalLink className="mt-0.5 h-3 w-3 shrink-0" />
            {task.output_link}
          </a>
        ) : (
          <span className="font-medium italic text-muted-foreground">
            Nothing submitted yet
          </span>
        )}
      </Row>
      {task.deadline && (
        <Row label="Deadline">
          {formatDeadline(task.deadline)}
          {task.original_deadline &&
            ` (first set to ${formatDeadline(task.original_deadline)})`}
        </Row>
      )}
      {task.submitted_at && (
        <Row label="Submitted">
          {new Date(task.submitted_at).toLocaleString()}
          {task.days_late > 0 && (
            <span className="text-destructive">
              {" "}
              ({formatDays(task.days_late)} late)
            </span>
          )}
        </Row>
      )}
      {task.late_reason && (
        <Row label="Reason for delay">{task.late_reason}</Row>
      )}
      {task.days_late > 0 && task.late_reason_status && (
        <Row label="Delay decision">
          {LATE_DECISION_LABELS[task.late_reason_status]}
        </Row>
      )}
      {task.remark && <Row label="Lead's remark">{task.remark}</Row>}
      {task.lead_suggested_rating && (
        <Row label="Lead's rating">
          {formatRating(task.lead_suggested_rating)}
        </Row>
      )}
      {task.lead_comment && (
        <Row label="Lead's comment">{task.lead_comment}</Row>
      )}
      {task.appraisal_note && (
        <Row label="Appraisal note">{task.appraisal_note}</Row>
      )}
    </dl>
  );
}

/** What the Appraiser decided and how the karma came out. */
export function AppraisalResult({ appraisal }: { appraisal: TTaskAppraisal }) {
  return (
    <dl className="divide-y divide-border/20 rounded-xl border border-success/30 bg-success/5">
      <Row label="Karma">{appraisal.karma}</Row>
      <Row label="Rating">{formatRating(appraisal.rating)}</Row>
      <Row label="Complexity">{appraisal.complexity}</Row>
      {appraisal.days_late > 0 && (
        <Row label="Late">
          {formatDays(appraisal.days_late)}
          {appraisal.late_cut > 0
            ? `, ${appraisal.late_cut}% taken off`
            : ", nothing taken off"}
        </Row>
      )}
      {appraisal.is_adjusted && appraisal.adjustment_reason && (
        <Row label="Why it was changed">{appraisal.adjustment_reason}</Row>
      )}
      <Row label="Appraised">
        {new Date(appraisal.appraised_at).toLocaleString()}
      </Row>
    </dl>
  );
}
