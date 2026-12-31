"use client";

import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useInterestGroupsList } from "@/features/interest-groups";
import { formatDate, formatDateTime } from "../lib/format";
import {
  CONTRIBUTION_TYPES,
  FIELD_LABELS,
  MEMBER_ROLES,
  MODES,
  optionLabel,
  PROGRAM_TYPES,
  PROJECT_TYPES,
  PROOF_TYPES,
} from "../lib/labels";
import type { LinkedRecord, ReviewSubmission, Submission } from "../schemas";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="whitespace-pre-wrap break-words text-sm text-foreground">
        {children ?? "—"}
      </dd>
    </div>
  );
}

function linkedText(record: LinkedRecord): string {
  switch (record.type) {
    case "CIRCLE_MEETING":
      return `${record.title} (${record.circle?.title ?? "circle"}, ${formatDateTime(record.meet_time)})`;
    case "EVENT":
      return `${record.title} (${record.status}, ended ${formatDateTime(record.end_datetime)})`;
    case "CVP_TASK":
      return `${record.title} (${formatDate(record.start_date)} to ${formatDate(record.end_date)})`;
    default:
      return record.title;
  }
}

function TypeFields({
  submission,
}: {
  submission: Submission | ReviewSubmission;
}) {
  const { details: d, submission_type: type, linked_record } = submission;
  // The IP response carries only the interest group's id.
  const { data: igs } = useInterestGroupsList(undefined, {
    enabled: type === "IP",
  });
  const linked = linked_record ? linkedText(linked_record) : "Nothing linked";
  const dates = `${formatDate(d.start_date)} to ${formatDate(d.end_date)}`;

  switch (type) {
    case "LC":
      return (
        <>
          <Field label="Kind">
            {optionLabel(PROGRAM_TYPES, d.program_type)}
          </Field>
          <Field label="Linked record">{linked}</Field>
          <Field label={FIELD_LABELS.ig_id}>{d.ig?.name}</Field>
          <Field label={FIELD_LABELS.topic}>{d.topic}</Field>
          <Field label="Dates">{dates}</Field>
          <Field label={FIELD_LABELS.mode}>{optionLabel(MODES, d.mode)}</Field>
          <Field label={FIELD_LABELS.participant_count}>
            {d.participant_count}
          </Field>
          <Field label={FIELD_LABELS.batch_department}>
            {d.batch_department}
          </Field>
          <Field label={FIELD_LABELS.proof_types}>
            {d.proof_types?.length
              ? d.proof_types.map((p) => optionLabel(PROOF_TYPES, p)).join(", ")
              : null}
          </Field>
        </>
      );
    case "MUMENT":
      return (
        <>
          <Field label={FIELD_LABELS.theme}>{d.theme}</Field>
          <Field label="Dates">{dates}</Field>
          <Field label={FIELD_LABELS.project_count}>{d.project_count}</Field>
          <Field label={FIELD_LABELS.ig_ids}>
            {d.igs?.length ? d.igs.map((ig) => ig.name).join(", ") : null}
          </Field>
          <Field label={FIELD_LABELS.college_recognition}>
            {d.college_recognition}
          </Field>
        </>
      );
    case "IP":
      return (
        <>
          <Field label={FIELD_LABELS.ig_id}>
            {igs?.response.interestGroup.find((ig) => ig.id === d.ig_id)?.name}
          </Field>
          <Field label={FIELD_LABELS.project_type}>
            {optionLabel(PROJECT_TYPES, d.project_type)}
          </Field>
          <Field label={FIELD_LABELS.problem_statement}>
            {d.problem_statement}
          </Field>
          <Field label={FIELD_LABELS.work_summary}>{d.work_summary}</Field>
          <Field label={FIELD_LABELS.beneficiaries}>{d.beneficiaries}</Field>
          <Field label={FIELD_LABELS.beneficiary_count}>
            {d.beneficiary_count}
          </Field>
          <Field label={FIELD_LABELS.reach}>{d.reach}</Field>
        </>
      );
    case "CVP":
      return <Field label={FIELD_LABELS.cvp_task_id}>{linked}</Field>;
  }
}

/** Read-only body of a submission, shared by the Lead and the reviewer. */
export function SubmissionDetails({
  submission,
}: {
  submission: Submission | ReviewSubmission;
}) {
  const { drive_url, members, submission_type: type } = submission;
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Field label={FIELD_LABELS.description}>
              {submission.description}
            </Field>
            <Field label={FIELD_LABELS.drive_url}>
              {drive_url && /^https?:\/\//i.test(drive_url) ? (
                <a
                  href={drive_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 break-all text-primary hover:underline"
                >
                  {drive_url}
                  <ExternalLink className="size-3 shrink-0" />
                </a>
              ) : (
                drive_url
              )}
            </Field>
            <TypeFields submission={submission} />
          </dl>
        </CardContent>
      </Card>

      {type !== "LC" && (
        <Card>
          <CardHeader>
            <CardTitle>
              {FIELD_LABELS.members} ({members.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {members.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nobody added.</p>
            ) : (
              <ul className="max-h-96 divide-y divide-border overflow-y-auto">
                {members.map((m) => (
                  <li
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {m.full_name}
                      </p>
                      <p className="truncate font-mono text-xs text-muted-foreground">
                        {m.muid}
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      {m.contribution_type && (
                        <Badge variant="outline">
                          {optionLabel(CONTRIBUTION_TYPES, m.contribution_type)}
                        </Badge>
                      )}
                      <Badge variant="secondary">
                        {optionLabel(MEMBER_ROLES[type], m.user_type)}
                      </Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
