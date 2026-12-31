import type {
  Submission,
  SubmissionDetails,
  SubmissionFormValues,
  SubmissionType,
} from "../schemas";

type DetailKey = keyof SubmissionFormValues["details"];

/** The keys each type accepts. Any other key is a 400 "Unknown field.". */
const DETAIL_KEYS: Record<SubmissionType, readonly DetailKey[]> = {
  LC: [
    "program_type",
    "circle_meeting_id",
    "event_id",
    "ig_id",
    "topic",
    "start_date",
    "end_date",
    "mode",
    "batch_department",
    "participant_count",
    "proof_types",
  ],
  MUMENT: [
    "theme",
    "start_date",
    "end_date",
    "project_count",
    "college_recognition",
    "ig_ids",
  ],
  IP: [
    "ig_id",
    "problem_statement",
    "project_type",
    "work_summary",
    "beneficiaries",
    "beneficiary_count",
    "reach",
  ],
  CVP: ["cvp_task_id"],
};

const NUMBER_KEYS: readonly DetailKey[] = [
  "participant_count",
  "project_count",
  "beneficiary_count",
];

const EMPTY_DETAILS: SubmissionFormValues["details"] = {
  program_type: "",
  circle_meeting_id: "",
  event_id: "",
  topic: "",
  mode: "",
  batch_department: "",
  participant_count: "",
  proof_types: [],
  ig_id: "",
  start_date: "",
  end_date: "",
  theme: "",
  project_count: "",
  college_recognition: "",
  ig_ids: [],
  problem_statement: "",
  project_type: "",
  work_summary: "",
  beneficiaries: "",
  beneficiary_count: "",
  reach: "",
  cvp_task_id: "",
};

/** Response `details` as form values: numbers become text, null becomes "". */
export function detailsToForm(
  details: SubmissionDetails,
): SubmissionFormValues["details"] {
  const entries = Object.entries(EMPTY_DETAILS).map(([key, empty]) => {
    const value = details[key as DetailKey];
    if (value === null || value === undefined) return [key, empty];
    return [key, Array.isArray(value) ? value : String(value)];
  });
  return Object.fromEntries(entries);
}

/** What picking a meeting or event fills in. */
export interface Prefill {
  title: string;
  description: string | null;
  details: SubmissionDetails;
}

/**
 * Fills the form from a picked record. Whatever the `last` pick filled in and
 * the Lead left alone is replaced; words the Lead wrote are kept.
 */
export function applyPrefill(
  current: SubmissionFormValues,
  next: Prefill,
  last: Prefill | null,
): SubmissionFormValues {
  const text = (value: string, old?: string | null, fresh?: string | null) =>
    !value || value === old ? (fresh ?? "") : value;
  const old = detailsToForm(last?.details ?? {});
  const fresh = detailsToForm(next.details);
  const details = Object.entries(current.details).map(([k, value]) => {
    const key = k as DetailKey;
    const replace =
      (next.details[key] ?? null) !== null ||
      String(value) === String(old[key]);
    return [key, replace ? fresh[key] : value];
  });
  return {
    ...current,
    title: text(current.title, last?.title, next.title),
    description: text(current.description, last?.description, next.description),
    details: Object.fromEntries(details),
  };
}

export function toFormValues(submission?: Submission): SubmissionFormValues {
  return {
    title: submission?.title ?? "",
    description: submission?.description ?? "",
    drive_url: submission?.drive_url ?? "",
    details: detailsToForm(submission?.details ?? {}),
    members: (submission?.members ?? []).map((m) => ({
      muid: m.muid,
      full_name: m.full_name,
      user_type: m.user_type,
      contribution_type: m.contribution_type ?? "",
    })),
  };
}

/**
 * Create / edit request body. An emptied value is sent as null so that an edit
 * clears it; the two list fields refuse null and are cleared with [].
 */
export function toPayload(type: SubmissionType, values: SubmissionFormValues) {
  const source = { ...values.details };
  // A session can't keep an event link, nor a workshop a meeting link.
  if (source.program_type === "LC_SESSION") source.event_id = "";
  if (source.program_type === "WORKSHOP") source.circle_meeting_id = "";

  const details = Object.fromEntries(
    DETAIL_KEYS[type].map((key) => {
      const value = source[key];
      if (Array.isArray(value)) return [key, value];
      const trimmed = value.trim();
      if (!trimmed) return [key, null];
      return [key, NUMBER_KEYS.includes(key) ? Number(trimmed) : trimmed];
    }),
  );

  return {
    title: values.title.trim(),
    description: values.description.trim() || null,
    drive_url: values.drive_url.trim() || null,
    details,
    // LC refuses the key itself, even as [].
    ...(type !== "LC" && {
      members: values.members.map((m) => ({
        muid: m.muid,
        user_type: m.user_type,
        ...(type === "IP" && {
          contribution_type: m.contribution_type || null,
        }),
      })),
    }),
  };
}

export type SubmissionPayload = ReturnType<typeof toPayload>;
