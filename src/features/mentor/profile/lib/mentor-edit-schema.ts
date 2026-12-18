import { z } from "zod";
import {
  isMentorLinkedin,
  LINKEDIN_ERROR,
  MAX_ABOUT_LENGTH,
  MAX_EXPERTISE_LENGTH,
  MAX_PREFERRED_IGS,
  MAX_REASON_LENGTH,
} from "../../lib/field-limits";
import { MentorHoursSchema } from "../../lib/hours";
import { type CurrentValues, splitProfileEdit } from "./split-profile-edit";

const baseMentorEditSchema = z.object({
  full_name: z.string().trim().min(1, "Name is required"),
  about: z.string().trim().optional(),
  // Optional here; only the onboarding form asks new applicants for three.
  expertise: z.array(z.string()).optional(),
  preferred_ig_ids: z.array(z.string()),
  hours: MentorHoursSchema.optional(),
  org: z.string().optional(),
  org_reason: z
    .string()
    .trim()
    .max(
      MAX_REASON_LENGTH,
      `Reason can be at most ${MAX_REASON_LENGTH} characters`,
    )
    .optional(),
  linkedin: z.string().trim().optional(),
  profile_pic: z.instanceof(File).optional(),
});

export type MentorEditValues = z.infer<typeof baseMentorEditSchema>;

/**
 * Edit form rules. Mentor fields are checked only when they changed, since
 * only changes are sent: a saved value that breaks a rule (e.g. an
 * admin-assigned mentor with no Interest Groups) must not block other edits.
 */
export const getMentorEditSchema = (
  current: CurrentValues & { org?: string | null },
) =>
  baseMentorEditSchema.superRefine((data, ctx) => {
    const addError = (path: keyof MentorEditValues, message: string) =>
      ctx.addIssue({ code: "custom", message, path: [path] });
    const { profilePatch, igChange } = splitProfileEdit(data, current);

    if (igChange?.length === 0) {
      addError(
        "preferred_ig_ids",
        "You must mentor at least one Interest Group",
      );
    }
    if (igChange && igChange.length > MAX_PREFERRED_IGS) {
      addError(
        "preferred_ig_ids",
        `You can mentor up to ${MAX_PREFERRED_IGS} Interest Groups`,
      );
    }
    if ((profilePatch.about?.length ?? 0) > MAX_ABOUT_LENGTH) {
      addError("about", `Bio can be at most ${MAX_ABOUT_LENGTH} characters`);
    }
    if ((profilePatch.expertise?.length ?? 0) > MAX_EXPERTISE_LENGTH) {
      addError(
        "expertise",
        `Expertise can be at most ${MAX_EXPERTISE_LENGTH} characters in total`,
      );
    }
    if (profilePatch.linkedin && !isMentorLinkedin(profilePatch.linkedin)) {
      addError("linkedin", LINKEDIN_ERROR);
    }
    if (data.org && data.org !== (current.org ?? "") && !data.org_reason) {
      addError(
        "org_reason",
        "Please provide a reason for changing your company.",
      );
    }
  });
