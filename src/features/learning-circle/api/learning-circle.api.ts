/**
 * Learning Circle API Functions
 *
 * 📍 src/features/learning-circle/api/learning-circle.api.ts
 *
 * All Learning Circle API calls with Zod validation.
 */

import { apiClient } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import {
  type ApproveMemberRequest,
  type AttendeeReportRequest,
  AttendeeReportResponseSchema,
  CircleDetailResponseSchema,
  CircleListResponseSchema,
  type CircleMember,
  CircleMembersResponseSchema,
  type CollegeListItem,
  CollegeListResponseSchema,
  type CreateCircleRequest,
  CreateCircleResponseSchema,
  type CreateMeetingRequest,
  type EditCircleRequest,
  EmptyResponseSchema,
  type Invite,
  InviteByLinkResponseSchema,
  InviteListResponseSchema,
  type InviteResponseRequest,
  type JoinMeetingRequest,
  type JoinRequest,
  JoinRequestListResponseSchema,
  type LearningCircle,
  type LearningCircleDetail,
  type Meeting,
  type MeetingDetail,
  MeetingDetailResponseSchema,
  MeetingListResponseSchema,
  type MeetingReportRequest,
  MeetingReportResponseSchema,
  type Pagination,
  type PublicMeetingListResponse,
  PublicMeetingListResponseSchema,
  type RemoveMemberRequest,
  type RespondJoinRequest,
  type SendInviteRequest,
  type TransferLeadRequest,
  type UserBasic,
  UserCircleListResponseSchema,
} from "../schemas";

// ============================================
// Form Dropdown Data
// ============================================

/** Get colleges for create circle form dropdown */
export async function getColleges(params?: {
  page?: number;
  perPage?: number;
  search?: string;
}): Promise<CollegeListItem[]> {
  const searchParams = new URLSearchParams();
  if (params?.page) searchParams.set("pageIndex", String(params.page));
  if (params?.perPage) searchParams.set("perPage", String(params.perPage));
  if (params?.search) searchParams.set("search", params.search);

  const url = searchParams.toString()
    ? `${endpoints.college.list}?${searchParams}`
    : endpoints.college.list;
  const response = await apiClient.get(url, CollegeListResponseSchema);
  return response.response.data;
}

// ============================================
// Circle Management
// ============================================

/** Get all learning circles (paginated) */
export async function getCircles(params?: {
  page?: number;
  perPage?: number;
  search?: string;
  status?: "joined" | "pending" | "not_joined";
  ig?: string;
}): Promise<{ circles: LearningCircle[]; pagination: Pagination }> {
  const searchParams = new URLSearchParams();
  if (params?.page) searchParams.set("pageIndex", String(params.page));
  if (params?.perPage) searchParams.set("perPage", String(params.perPage));
  if (params?.search) searchParams.set("search", params.search);
  if (params?.status) searchParams.set("status", params.status);
  if (params?.ig) searchParams.set("ig", params.ig);

  const url = searchParams.toString()
    ? `${endpoints.learningCircle.list}?${searchParams}`
    : endpoints.learningCircle.list;
  const response = await apiClient.get(url, CircleListResponseSchema);
  return {
    circles: response.response.data,
    pagination: response.response.pagination,
  };
}

/** Get circle details */
export async function getCircleDetail(
  circleId: string,
): Promise<LearningCircleDetail> {
  const response = await apiClient.get(
    endpoints.learningCircle.info(circleId),
    CircleDetailResponseSchema,
  );
  return response.response;
}

/** Get circle members */
export async function getCircleMembers(
  circleId: string,
): Promise<{ owner: UserBasic | null; members: CircleMember[] }> {
  const response = await apiClient.get(
    endpoints.learningCircle.members(circleId),
    CircleMembersResponseSchema,
  );
  return response.response;
}

/** Create learning circle */
export async function createCircle(data: CreateCircleRequest): Promise<string> {
  const response = await apiClient.post(
    endpoints.learningCircle.create,
    data,
    CreateCircleResponseSchema,
  );
  return response.response.circle_id;
}

/** Edit learning circle */
export async function editCircle(
  circleId: string,
  data: EditCircleRequest,
): Promise<void> {
  await apiClient.put(
    endpoints.learningCircle.edit(circleId),
    data,
    EmptyResponseSchema,
  );
}

/** Delete learning circle */
export async function deleteCircle(circleId: string): Promise<void> {
  await apiClient.delete(
    endpoints.learningCircle.delete(circleId),
    undefined,
    EmptyResponseSchema,
  );
}

// ============================================
// Member Management
// ============================================

/** Accept or reject a pending member */
export async function approveMember(
  circleId: string,
  data: ApproveMemberRequest,
): Promise<void> {
  await apiClient.post(
    endpoints.learningCircle.membersAdd(circleId),
    data,
    EmptyResponseSchema,
  );
}

/** Transfer lead role to another member */
export async function transferLead(
  circleId: string,
  data: TransferLeadRequest,
): Promise<void> {
  await apiClient.post(
    endpoints.learningCircle.transferLead(circleId),
    data,
    EmptyResponseSchema,
  );
}

/** Remove (kick) a member from a circle. Lead/creator only. */
export async function removeMember(
  circleId: string,
  data: RemoveMemberRequest,
): Promise<void> {
  await apiClient.delete(
    endpoints.learningCircle.removeMember(circleId),
    data,
    EmptyResponseSchema,
  );
}

/** Leave a circle. Member only — creator/lead must transfer/delete instead. */
export async function leaveCircle(circleId: string): Promise<void> {
  await apiClient.delete(
    endpoints.learningCircle.leaveCircle(circleId),
    undefined,
    EmptyResponseSchema,
  );
}

// ============================================
// Join & Invite
// ============================================

/** Request to join a circle */
export async function joinCircle(
  circleId: string,
): Promise<string | undefined> {
  const response = await apiClient.post(
    endpoints.learningCircle.join(circleId),
    {},
    EmptyResponseSchema,
  );
  // Says whether a request was sent or a lead's invitation was accepted.
  return response.message?.general?.[0];
}

/** Lead/creator: list pending join requests for a circle (GET join/<id>/) */
export async function getJoinRequests(
  circleId: string,
): Promise<JoinRequest[]> {
  const response = await apiClient.get(
    endpoints.learningCircle.join(circleId),
    JoinRequestListResponseSchema,
  );
  return response.response;
}

/** Lead/creator: accept or reject a pending join request (PATCH join/<id>/) */
export async function respondToJoinRequest(
  circleId: string,
  data: RespondJoinRequest,
): Promise<void> {
  await apiClient.patch(
    endpoints.learningCircle.join(circleId),
    data,
    EmptyResponseSchema,
  );
}

/** Send an invite to a user for a circle */
export async function sendInvite(
  circleId: string,
  data: SendInviteRequest,
): Promise<void> {
  await apiClient.post(
    endpoints.learningCircle.invite(circleId),
    data,
    EmptyResponseSchema,
  );
}

/** Get sent invites for a circle */
export async function getSentInvites(circleId: string): Promise<Invite[]> {
  const response = await apiClient.get(
    endpoints.learningCircle.inviteSent(circleId),
    InviteListResponseSchema,
  );
  return response.response;
}

/** Revoke a sent invite as a circle lead/owner */
export async function revokeInvite(
  circleId: string,
  linkId: string,
): Promise<void> {
  await respondToJoinRequest(circleId, {
    link_id: linkId,
    action: "reject",
  });
}

/** Get current user's pending invites */
export async function getMyPendingInvites(): Promise<Invite[]> {
  const response = await apiClient.get(
    endpoints.learningCircle.inviteStatus,
    InviteListResponseSchema,
  );
  return response.response;
}

/** Accept or reject an invite */
export async function respondToInvite(
  data: InviteResponseRequest & { id: string },
): Promise<void> {
  await apiClient.post(
    endpoints.learningCircle.inviteStatus,
    data,
    EmptyResponseSchema,
  );
}

/** Look up an invite by link_id */
export async function getInviteByLink(linkId: string): Promise<Invite> {
  const response = await apiClient.get(
    endpoints.learningCircle.inviteStatusByLink(linkId),
    InviteByLinkResponseSchema,
  );
  return response.response;
}

/** Accept or reject an invite by link_id */
export async function respondToInviteByLink(
  linkId: string,
  data: InviteResponseRequest,
): Promise<void> {
  await apiClient.post(
    endpoints.learningCircle.inviteStatusByLink(linkId),
    data,
    EmptyResponseSchema,
  );
}

// ============================================
// Meeting Management
// ============================================

/** Get meetings for a circle */
export async function getCircleMeetings(circleId: string): Promise<Meeting[]> {
  const response = await apiClient.get(
    endpoints.learningCircle.meetingList(circleId),
    MeetingListResponseSchema,
  );
  return response.response.data;
}

/** Get public meetings with pagination */
export async function getPublicMeetings(params?: {
  ig_id?: string;
  page?: number;
  perPage?: number;
  search?: string;
}): Promise<PublicMeetingListResponse["response"]> {
  const searchParams = new URLSearchParams();
  if (params?.ig_id) searchParams.set("ig_id", params.ig_id);
  if (params?.page) searchParams.set("pageIndex", String(params.page));
  if (params?.perPage) searchParams.set("perPage", String(params.perPage));
  if (params?.search) searchParams.set("search", params.search);

  const url = `${endpoints.learningCircle.meetingListPublic}?${searchParams}`;
  const response = await apiClient.get(url, PublicMeetingListResponseSchema);
  return response.response;
}

/** Get user's meetings */
export async function getUserMeetings(params?: {
  saved?: boolean;
  participated?: boolean;
  category?: string;
}): Promise<Meeting[]> {
  const searchParams = new URLSearchParams();
  if (params?.saved) searchParams.set("saved", "true");
  if (params?.participated) searchParams.set("participated", "true");
  if (params?.category) searchParams.set("category", params.category);

  const url = `${endpoints.learningCircle.meetingListUser}?${searchParams}`;
  const response = await apiClient.get(url, MeetingListResponseSchema);
  return response.response.data;
}

/** Get meeting details */
export async function getMeetingDetail(
  meetingId: string,
): Promise<MeetingDetail> {
  const response = await apiClient.get(
    endpoints.learningCircle.meetingInfo(meetingId),
    MeetingDetailResponseSchema,
  );
  return response.response;
}

/**
 * Create meeting.
 *
 * @param circleId - The circle to create the meeting in.
 * @param data - Meeting payload.  `meet_time` MUST be a UTC ISO-8601 string
 *   that is at least {@link MIN_BUFFER_MINUTES} minutes in the future.
 *
 * ⚠️  BUG-013: The Django backend must independently enforce this rule
 * (e.g. `if meet_time <= timezone.now(): raise ValidationError`).  The
 * frontend Zod schemas catch the common case, but a direct API call can
 * bypass them.
 */
export async function createMeeting(
  circleId: string,
  data: CreateMeetingRequest,
): Promise<void> {
  await apiClient.post(
    endpoints.learningCircle.meetingCreate(circleId),
    data,
    EmptyResponseSchema,
  );
}

/**
 * Edit meeting.
 *
 * @param meetingId - The meeting to update.
 * @param data - Partial meeting payload.  If `meet_time` is provided it MUST
 *   be a UTC ISO-8601 string that is at least {@link MIN_BUFFER_MINUTES}
 *   minutes in the future.
 *
 * ⚠️  BUG-013: Same backend enforcement requirement as `createMeeting`.
 */
export async function editMeeting(
  meetingId: string,
  data: Partial<CreateMeetingRequest>,
): Promise<void> {
  await apiClient.put(
    endpoints.learningCircle.meetingEdit(meetingId),
    data,
    EmptyResponseSchema,
  );
}

/** Delete meeting */
export async function deleteMeeting(meetingId: string): Promise<void> {
  await apiClient.delete(
    endpoints.learningCircle.meetingDelete(meetingId),
    undefined,
    EmptyResponseSchema,
  );
}

// ============================================
// Meeting Participation
// ============================================

/** RSVP to meeting */
export async function rsvpMeeting(meetingId: string): Promise<void> {
  await apiClient.post(
    endpoints.learningCircle.meetingRsvp(meetingId),
    {},
    EmptyResponseSchema,
  );
}

/** Remove RSVP from meeting */
export async function removeRsvpMeeting(meetingId: string): Promise<void> {
  await apiClient.delete(
    endpoints.learningCircle.meetingRsvp(meetingId),
    undefined,
    EmptyResponseSchema,
  );
}

/** Join meeting with code */
export async function joinMeeting(
  meetingId: string,
  data: JoinMeetingRequest,
): Promise<void> {
  await apiClient.post(
    endpoints.learningCircle.meetingJoin(meetingId),
    data,
    EmptyResponseSchema,
  );
}

/** Leave meeting */
export async function leaveMeeting(meetingId: string): Promise<void> {
  await apiClient.delete(
    endpoints.learningCircle.meetingLeave(meetingId),
    undefined,
    EmptyResponseSchema,
  );
}

// ============================================
// Meeting Reports
// ============================================

/** Submit attendee report */
export async function submitAttendeeReport(
  meetingId: string,
  data: AttendeeReportRequest,
): Promise<void> {
  await apiClient.post(
    endpoints.learningCircle.attendeeReport(meetingId),
    data,
    EmptyResponseSchema,
  );
}

/** Get attendee report */
export async function getAttendeeReport(meetingId: string) {
  const response = await apiClient.get(
    endpoints.learningCircle.attendeeReport(meetingId),
    AttendeeReportResponseSchema,
  );
  return response.response;
}

/** Delete attendee report */
export async function deleteAttendeeReport(meetingId: string): Promise<void> {
  await apiClient.delete(
    endpoints.learningCircle.attendeeReport(meetingId),
    undefined,
    EmptyResponseSchema,
  );
}

/** Submit meeting report (organizer) */
export async function submitMeetingReport(
  meetingId: string,
  data: MeetingReportRequest,
): Promise<void> {
  await apiClient.post(
    endpoints.learningCircle.meetingReport(meetingId),
    data,
    EmptyResponseSchema,
  );
}

/** Get meeting report (organizer) */
export async function getMeetingReport(meetingId: string) {
  const response = await apiClient.get(
    endpoints.learningCircle.meetingReport(meetingId),
    MeetingReportResponseSchema,
  );
  return response.response;
}

/** Delete meeting report (organizer) */
export async function deleteMeetingReport(meetingId: string): Promise<void> {
  await apiClient.delete(
    endpoints.learningCircle.meetingReport(meetingId),
    undefined,
    EmptyResponseSchema,
  );
}

/** Get learning circles the current user has joined */
export async function getUserCircles(params?: {
  ig?: string;
}): Promise<LearningCircle[]> {
  const searchParams = new URLSearchParams();
  if (params?.ig) searchParams.set("ig", params.ig);

  const url = searchParams.toString()
    ? `${endpoints.learningCircle.userCircles}?${searchParams}`
    : endpoints.learningCircle.userCircles;
  const response = await apiClient.get(url, UserCircleListResponseSchema);
  return response.response.data;
}
