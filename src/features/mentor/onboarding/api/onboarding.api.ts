import { apiClient } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import type { MentorProfilePatch } from "../../profile/lib/split-profile-edit";
import type { MentorProfileWrite } from "../schemas";
import {
  type MentorApplication,
  MentorApplicationResponseSchema,
  type MentorStatusData,
  MentorStatusResponseSchema,
} from "../schemas";

// ─── GET /status/ ─────────────────────────────────────────────────────────────
// Returns status, verification_note, mentor_id for the authenticated user.
export async function getMentorApplicationStatus(): Promise<MentorStatusData> {
  const res = await apiClient.get(
    endpoints.mentor.status,
    MentorStatusResponseSchema,
    { skipAuthRedirectOn403: true },
  );
  return res.response;
}

// ─── GET /register/?id= ───────────────────────────────────────────────────────
// One of the user's own applications, any status — the edit/reapply prefill
// source (GET /profile/ only serves APPROVED mentors).
export async function getMentorApplicationById(
  id: string,
): Promise<MentorApplication> {
  const res = await apiClient.get(
    `${endpoints.mentor.register}?id=${encodeURIComponent(id)}`,
    MentorApplicationResponseSchema,
    { skipAuthRedirectOn403: true },
  );
  return res.response;
}

// ─── POST /register/ ──────────────────────────────────────────────────────────
// Submit a new mentor application.
export async function submitMentorApplication(
  data: MentorProfileWrite,
): Promise<MentorApplication> {
  const res = await apiClient.post(
    endpoints.mentor.register,
    data,
    MentorApplicationResponseSchema,
    { skipAuthRedirectOn403: true },
  );
  return res.response;
}

// ─── PATCH /register/ ─────────────────────────────────────────────────────────
// Update a PENDING or REJECTED application (re-submits rejected ones as PENDING).
export async function updateMentorApplication(
  data: Partial<MentorProfileWrite>,
): Promise<MentorApplication> {
  const res = await apiClient.patch(
    endpoints.mentor.register,
    data,
    MentorApplicationResponseSchema,
    { skipAuthRedirectOn403: true },
  );
  return res.response;
}

// ─── GET /profile/ ────────────────────────────────────────────────────────────
// Full profile — only available for APPROVED mentors.
export async function getMentorProfile(): Promise<MentorApplication> {
  const res = await apiClient.get(
    endpoints.mentor.profile,
    MentorApplicationResponseSchema,
    { skipAuthRedirectOn403: true },
  );
  return res.response;
}

// ─── PATCH /profile/ ──────────────────────────────────────────────────────────
// Update approved mentor profile.
export async function updateMentorProfile(
  data: MentorProfilePatch,
): Promise<MentorApplication> {
  const res = await apiClient.patch(
    endpoints.mentor.profile,
    data,
    MentorApplicationResponseSchema,
    { skipAuthRedirectOn403: true },
  );
  return res.response;
}
