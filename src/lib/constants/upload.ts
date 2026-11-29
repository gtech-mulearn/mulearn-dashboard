/**
 * Upload limits.
 *
 * MAX_IMAGE_UPLOAD_MB is the limit for one image. It matches the backend's own
 * per-image checks (5 MB, e.g. UserProfileCoverView.MAX_COVER_SIZE_BYTES) and is
 * the single source of truth for every image picker in the app.
 */
export const MAX_IMAGE_UPLOAD_MB = 5;

/**
 * The limit for a whole request body: the `client_max_body_size 10m` that
 * backend issue 0033 (ADR-006) plans for nginx in front of the backend. That
 * config isn't in place yet, so until it is the server's real limit may be
 * lower, and a 413 can come under 10 MB. `apiClient` and `authedFetch` add up the files in a FormData and refuse
 * the request before sending it when they come to more than this (issue 0043).
 */
export const MAX_REQUEST_BODY_MB = 10;

const MAX_IMAGE_UPLOAD_BYTES = MAX_IMAGE_UPLOAD_MB * 1024 * 1024;

/** Human-readable limit for UI hint text, e.g. "Max 1MB". */
export const MAX_IMAGE_UPLOAD_LABEL = `Max ${MAX_IMAGE_UPLOAD_MB}MB`;

/**
 * Validate a user-selected image. Returns an error message, or null if valid.
 */
export function validateImageFile(file: File): string | null {
  if (!file.type.startsWith("image/")) {
    return "Invalid file type. Please upload a PNG, JPG, GIF, or WebP image.";
  }
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    const actualMB = (file.size / (1024 * 1024)).toFixed(1);
    return `Image is ${actualMB}MB. Maximum size is ${MAX_IMAGE_UPLOAD_MB}MB.`;
  }
  return null;
}
