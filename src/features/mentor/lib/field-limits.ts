/**
 * Field rules shared by the mentor forms. They mirror the backend serializers
 * in api/dashboard/mentor (serializers.py, dash_mentor_helper.py).
 */

/** dash_mentor_helper.MAX_PREFERRED_IGS. */
export const MAX_PREFERRED_IGS = 5;
export const MAX_ABOUT_LENGTH = 1000;
/** `expertise` is limited as the joined string, not per chip. */
export const MAX_EXPERTISE_LENGTH = 5000;
export const MAX_REASON_LENGTH = 1000;
export const MAX_LINKEDIN_LENGTH = 255;

// Personal profiles only (/in/). \p{L}\p{N} because Python's \w is Unicode.
const LINKEDIN_PROFILE_RE =
  /^https?:\/\/(www\.)?linkedin\.com\/in\/[\p{L}\p{N}_\-.~:/?#[\]@!$&'()*+,;=]+$/u;

export const LINKEDIN_ERROR =
  "Enter a valid LinkedIn profile URL (e.g. https://www.linkedin.com/in/username)";

export function isMentorLinkedin(url: string): boolean {
  return url.length <= MAX_LINKEDIN_LENGTH && LINKEDIN_PROFILE_RE.test(url);
}
