import { describe, expect, it } from "vitest";
import { itMakesOnlyGatewayPaths } from "@/test-utils/gateway-paths";
import { learningCirclePaths } from "./paths";

describe("learningCirclePaths", () => {
  it("keeps every learning-circle URL exactly as it was in src/api/endpoints.ts", () => {
    const urls = Object.fromEntries(
      Object.entries(learningCirclePaths).map(([key, path]) => [
        key,
        typeof path === "function" ? path("ID") : path,
      ]),
    );
    expect(urls).toMatchInlineSnapshot(`
      {
        "attendeeReport": "/api/v1/dashboard/learningcircle/meeting/attendee-report/ID/",
        "create": "/api/v1/dashboard/learningcircle/create/",
        "delete": "/api/v1/dashboard/learningcircle/delete/ID/",
        "edit": "/api/v1/dashboard/learningcircle/edit/ID/",
        "info": "/api/v1/dashboard/learningcircle/info/ID/",
        "invite": "/api/v1/dashboard/learningcircle/invite/ID/",
        "inviteSent": "/api/v1/dashboard/learningcircle/invite/sent/ID/",
        "inviteStatus": "/api/v1/dashboard/learningcircle/invite/status/",
        "inviteStatusByLink": "/api/v1/dashboard/learningcircle/invite/status/ID/",
        "join": "/api/v1/dashboard/learningcircle/join/ID/",
        "leaveCircle": "/api/v1/dashboard/learningcircle/leave/ID/",
        "list": "/api/v1/dashboard/learningcircle/list/",
        "meetingCreate": "/api/v1/dashboard/learningcircle/meeting/create/ID/",
        "meetingDelete": "/api/v1/dashboard/learningcircle/meeting/delete/ID/",
        "meetingEdit": "/api/v1/dashboard/learningcircle/meeting/edit/ID/",
        "meetingInfo": "/api/v1/dashboard/learningcircle/meeting/info/ID/",
        "meetingJoin": "/api/v1/dashboard/learningcircle/meeting/join/ID/",
        "meetingLeave": "/api/v1/dashboard/learningcircle/meeting/leave/ID/",
        "meetingList": "/api/v1/dashboard/learningcircle/meeting/list/ID/",
        "meetingListPublic": "/api/v1/dashboard/learningcircle/meeting/list-public/",
        "meetingListUser": "/api/v1/dashboard/learningcircle/meeting/list/",
        "meetingReport": "/api/v1/dashboard/learningcircle/meeting/report/ID/",
        "meetingReportExport": "/api/v1/dashboard/learningcircle/meeting/report/export/ID/",
        "meetingRsvp": "/api/v1/dashboard/learningcircle/meeting/rsvp/ID/",
        "members": "/api/v1/dashboard/learningcircle/members/ID/",
        "membersAdd": "/api/v1/dashboard/learningcircle/members/add/ID/",
        "removeMember": "/api/v1/dashboard/learningcircle/members/remove/ID/",
        "transferLead": "/api/v1/dashboard/learningcircle/transfer-lead/ID/",
        "userCircles": "/api/v1/dashboard/learningcircle/user-circles/",
      }
    `);
  });

  itMakesOnlyGatewayPaths("learningCirclePaths", learningCirclePaths);
});
