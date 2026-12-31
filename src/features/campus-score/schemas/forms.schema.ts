import { z } from "zod";
import { CVP_TASK_STATUSES, type SubmissionType } from "./campus-score.schema";

// A draft may be half-filled, so this checks formats and the few keys the
// backend needs on create. What a submission needs before review is checked by
// the backend on submit, which returns every problem at once.

const text = (max: number) =>
  z.string().max(max, `Use ${max} characters or fewer`);

const wholeNumber = (min: number) =>
  z
    .string()
    .refine((v) => v === "" || /^\d+$/.test(v), "Enter a whole number")
    .refine((v) => v === "" || Number(v) >= min, `Must be at least ${min}`);

const isHttpUrl = (value: string) => {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

const DetailsFormSchema = z.object({
  program_type: z.string(),
  circle_meeting_id: z.string(),
  event_id: z.string(),
  topic: text(200),
  mode: z.string(),
  batch_department: text(150),
  participant_count: wholeNumber(1),
  proof_types: z.array(z.string()),
  ig_id: z.string(),
  start_date: z.string(),
  end_date: z.string(),
  theme: text(150),
  project_count: wholeNumber(0),
  college_recognition: z.string(),
  ig_ids: z.array(z.string()),
  problem_statement: z.string(),
  project_type: z.string(),
  work_summary: z.string(),
  beneficiaries: text(255),
  beneficiary_count: wholeNumber(0),
  reach: text(30),
  cvp_task_id: z.string(),
});

const MemberFormSchema = z.object({
  muid: z.string(),
  full_name: z.string(),
  user_type: z.string(),
  contribution_type: z.string(),
});

const SubmissionFormBaseSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: text(500),
  drive_url: text(500).refine(
    (v) => v.trim() === "" || isHttpUrl(v.trim()),
    "Enter a link that starts with http:// or https://",
  ),
  details: DetailsFormSchema,
  members: z.array(MemberFormSchema).max(500, "Add 500 people or fewer"),
});

export const submissionFormSchema = (type: SubmissionType) =>
  SubmissionFormBaseSchema.superRefine((values, ctx) => {
    const { details } = values;
    if (type === "LC" && !details.program_type) {
      ctx.addIssue({
        code: "custom",
        path: ["details", "program_type"],
        message: "Choose a session or a workshop",
      });
    }
    if (type === "IP" && !details.ig_id) {
      ctx.addIssue({
        code: "custom",
        path: ["details", "ig_id"],
        message: "Select the interest group",
      });
    }
    if (
      details.start_date &&
      details.end_date &&
      details.end_date < details.start_date
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["details", "end_date"],
        message: "Can't be before the start date",
      });
    }
  });

export type SubmissionFormValues = z.infer<typeof SubmissionFormBaseSchema>;
export type MemberFormValue = z.infer<typeof MemberFormSchema>;

export const CvpTaskFormSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(150),
    description: z.string().trim().min(1, "Description is required"),
    deliverables: z.string().trim().min(1, "Deliverables are required"),
    start_date: z.string().min(1, "Start date is required"),
    end_date: z.string().min(1, "End date is required"),
    status: z.enum(CVP_TASK_STATUSES),
  })
  .refine((v) => !v.start_date || !v.end_date || v.end_date >= v.start_date, {
    path: ["end_date"],
    message: "Can't be before the start date",
  });

export type CvpTaskFormValues = z.infer<typeof CvpTaskFormSchema>;
