/**
 * Backend paths the learning-circle feature calls (issue 0039).
 *
 * 📍 src/features/learning-circle/api/paths.ts
 *
 * Moved here from the `learningCircle` group of src/api/endpoints.ts; no code outside the feature
 * used it, so the whole group moved.
 */
import { definePaths } from "@/api/paths";

export const learningCirclePaths = definePaths({
  // Circle Management
  /** GET - List all learning circles */
  list: "/api/v1/dashboard/learningcircle/list/",
  /** GET - Get circle details */
  info: (id: string) => `/api/v1/dashboard/learningcircle/info/${id}/`,
  /** POST - Create learning circle */
  create: "/api/v1/dashboard/learningcircle/create/",
  /** PUT - Edit learning circle */
  edit: (id: string) => `/api/v1/dashboard/learningcircle/edit/${id}/`,
  /** DELETE - Delete learning circle */
  delete: (id: string) => `/api/v1/dashboard/learningcircle/delete/${id}/`,
  /** GET - Get circle members */
  members: (id: string) => `/api/v1/dashboard/learningcircle/members/${id}/`,
  /** POST - Accept/reject pending member */
  membersAdd: (id: string) =>
    `/api/v1/dashboard/learningcircle/members/add/${id}/`,
  /** POST - Transfer lead role to a member */
  transferLead: (id: string) =>
    `/api/v1/dashboard/learningcircle/transfer-lead/${id}/`,
  /** POST - Request to join a circle */
  join: (id: string) => `/api/v1/dashboard/learningcircle/join/${id}/`,
  /** DELETE - Leave a circle (member only, not creator/lead) */
  leaveCircle: (id: string) => `/api/v1/dashboard/learningcircle/leave/${id}/`,
  /** DELETE - Remove (kick) a member from a circle (lead/creator only) */
  removeMember: (id: string) =>
    `/api/v1/dashboard/learningcircle/members/remove/${id}/`,
  /** GET - User's own circles */
  userCircles: "/api/v1/dashboard/learningcircle/user-circles/",

  // Invite Management
  /** POST - Send an invite to a circle */
  invite: (id: string) => `/api/v1/dashboard/learningcircle/invite/${id}/`,
  /** GET - List sent invites for a circle */
  inviteSent: (id: string) =>
    `/api/v1/dashboard/learningcircle/invite/sent/${id}/`,
  /** GET/POST - Current user's pending invites */
  inviteStatus: "/api/v1/dashboard/learningcircle/invite/status/",
  /** GET/POST - Invite by link_id */
  inviteStatusByLink: (linkId: string) =>
    `/api/v1/dashboard/learningcircle/invite/status/${linkId}/`,

  // Meeting Management
  /** POST - Create meeting for circle */
  meetingCreate: (circleId: string) =>
    `/api/v1/dashboard/learningcircle/meeting/create/${circleId}/`,
  /** GET - List meetings for circle */
  meetingList: (circleId: string) =>
    `/api/v1/dashboard/learningcircle/meeting/list/${circleId}/`,
  /** GET - List all public meetings */
  meetingListPublic: "/api/v1/dashboard/learningcircle/meeting/list-public/",
  /** GET - List user's meetings */
  meetingListUser: "/api/v1/dashboard/learningcircle/meeting/list/",
  /** GET - Get meeting details */
  meetingInfo: (id: string) =>
    `/api/v1/dashboard/learningcircle/meeting/info/${id}/`,
  /** PUT - Edit meeting */
  meetingEdit: (id: string) =>
    `/api/v1/dashboard/learningcircle/meeting/edit/${id}/`,
  /** DELETE - Delete meeting */
  meetingDelete: (id: string) =>
    `/api/v1/dashboard/learningcircle/meeting/delete/${id}/`,

  // Meeting Participation
  /** POST - RSVP to meeting */
  meetingRsvp: (id: string) =>
    `/api/v1/dashboard/learningcircle/meeting/rsvp/${id}/`,
  /** POST - Join meeting with code */
  meetingJoin: (id: string) =>
    `/api/v1/dashboard/learningcircle/meeting/join/${id}/`,
  /** DELETE - Leave meeting */
  meetingLeave: (id: string) =>
    `/api/v1/dashboard/learningcircle/meeting/leave/${id}/`,

  // Meeting Reports
  /** POST/GET/DELETE - Attendee report */
  attendeeReport: (id: string) =>
    `/api/v1/dashboard/learningcircle/meeting/attendee-report/${id}/`,
  /** POST/GET/DELETE - Meeting report (organizer) */
  meetingReport: (id: string) =>
    `/api/v1/dashboard/learningcircle/meeting/report/${id}/`,
  /** GET - Export meeting attendees as CSV (owner/lead only) */
  meetingReportExport: (id: string) =>
    `/api/v1/dashboard/learningcircle/meeting/report/export/${id}/`,
} as const);
