import type { BadgeProps } from "@/components/ui/badge";
import type {
  CvpTaskStatus,
  LOG_ACTIONS,
  LOG_ENTITIES,
  SubmissionFormValues,
  SubmissionStatus,
  SubmissionType,
} from "../schemas";

export const TYPE_INFO: Record<
  SubmissionType,
  { label: string; points: number; description: string }
> = {
  LC: {
    label: "Learning circle",
    points: 50,
    description: "A learning circle session or a workshop your campus ran.",
  },
  MUMENT: {
    label: "Mument sprint",
    points: 100,
    description: "A finished Mument sprint of at least 30 days.",
  },
  IP: {
    label: "Impact project",
    points: 200,
    description: "A project your campus built for real people.",
  },
  CVP: {
    label: "Volunteer task",
    points: 100,
    description: "A campus volunteer (CVP) task published by the μLearn team.",
  },
};

export const STATUS_LABELS: Record<SubmissionStatus, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Waiting for review",
  CHANGES_REQUESTED: "Changes requested",
  REJECTED: "Rejected",
  RESUBMITTED: "Resubmitted",
  APPROVED: "Approved",
  REVOKED: "Revoked",
};

export const STATUS_VARIANTS: Record<SubmissionStatus, BadgeProps["variant"]> =
  {
    DRAFT: "secondary",
    SUBMITTED: "default",
    CHANGES_REQUESTED: "warning",
    REJECTED: "destructive",
    RESUBMITTED: "purple",
    APPROVED: "success",
    REVOKED: "destructive",
  };

export const CVP_STATUS_LABELS: Record<CvpTaskStatus, string> = {
  DRAFT: "Draft",
  ACTIVE: "Active",
  CLOSED: "Closed",
};

export interface Option {
  value: string;
  label: string;
}

export const PROGRAM_TYPES: Option[] = [
  { value: "LC_SESSION", label: "Learning circle session" },
  { value: "WORKSHOP", label: "Workshop" },
];
export const MODES: Option[] = [
  { value: "ONLINE", label: "Online" },
  { value: "OFFLINE", label: "Offline" },
];
export const PROOF_TYPES: Option[] = [
  { value: "REPOSITORY", label: "Repository" },
  { value: "DEPLOYMENT", label: "Deployment" },
  { value: "BLOG", label: "Blog" },
  { value: "RECORDING", label: "Recording" },
  { value: "OUTCOME_SUMMARY", label: "Outcome summary" },
];
export const PROJECT_TYPES: Option[] = [
  { value: "TECH", label: "Tech" },
  { value: "NON_TECH", label: "Non-tech" },
  { value: "MIXED", label: "Mixed" },
];
export const CONTRIBUTION_TYPES: Option[] = [
  { value: "TECH", label: "Tech" },
  { value: "DESIGN", label: "Design" },
  { value: "CONTENT", label: "Content" },
  { value: "MARKETING", label: "Marketing" },
  { value: "RESEARCH", label: "Research" },
  { value: "OTHER", label: "Other" },
];
/** Member roles per type; LC has no members (they go in the Drive folder). */
export const MEMBER_ROLES: Record<SubmissionType, Option[]> = {
  LC: [],
  MUMENT: [
    { value: "CORE_TEAM", label: "Core team" },
    { value: "PARTICIPANT", label: "Participant" },
  ],
  IP: [
    { value: "LEAD", label: "Lead" },
    { value: "CORE_TEAM", label: "Core team" },
    { value: "CONTRIBUTOR", label: "Contributor" },
  ],
  CVP: [{ value: "VOLUNTEER", label: "Volunteer" }],
};

export const optionLabel = (options: Option[], value?: string | null) =>
  options.find((o) => o.value === value)?.label ?? value ?? "—";

/** Field names as the form and the detail page show them. */
export const FIELD_LABELS: Record<
  | keyof SubmissionFormValues["details"]
  | "title"
  | "description"
  | "drive_url"
  | "members",
  string
> = {
  title: "Title",
  description: "Description",
  drive_url: "Google Drive link",
  members: "People",
  program_type: "What was it?",
  circle_meeting_id: "Learning circle meeting",
  event_id: "Workshop event",
  topic: "Topic",
  mode: "Mode",
  batch_department: "Batch or department",
  participant_count: "Participants",
  proof_types: "Proof of work",
  ig_id: "Interest group",
  start_date: "Start date",
  end_date: "End date",
  theme: "Theme",
  project_count: "Number of projects",
  college_recognition: "College recognition",
  ig_ids: "Interest groups",
  problem_statement: "Problem statement",
  project_type: "Project type",
  work_summary: "Work done",
  beneficiaries: "Who benefits",
  beneficiary_count: "Number of people who benefit",
  reach: "Reach",
  cvp_task_id: "Volunteer task",
};

/** Label for a FieldError path such as "details.start_date". */
export function fieldLabel(path: string): string {
  const key = path.replace(/^details\./, "").split(".")[0];
  return FIELD_LABELS[key as keyof typeof FIELD_LABELS] ?? key;
}

export const LOG_ACTION_LABELS: Record<(typeof LOG_ACTIONS)[number], string> = {
  CAMPUS_SUB_SUBMIT: "Submitted",
  CAMPUS_SUB_REVIEW: "Reviewed",
  CAMPUS_POINTS_REVERSE: "Points taken back",
  CVP_TASK_MANAGE: "Volunteer task changed",
};
export const LOG_ENTITY_LABELS: Record<(typeof LOG_ENTITIES)[number], string> =
  {
    campus_submission: "Submission",
    campus_cvp_task: "Volunteer task",
  };
