import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CvpTaskDetailView,
  CvpTasksView,
  EditSubmissionView,
  LogsView,
  NewSubmissionView,
  ReviewDetailView,
  ReviewListView,
  SubmissionDetailView,
  SubmissionsView,
} from ".";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  usePathname: () => "/dashboard/management/campus-score",
  useSearchParams: () => new URLSearchParams(),
}));

const NOW = "2026-12-31T06:00:58.400250Z";
const user = { id: "u1", muid: "ravi@mulearn", full_name: "Ravi" };
const campus = { id: "c1", title: "ABC College", code: "ABC" };
const pagination = {
  count: 1,
  totalPages: 1,
  isNext: false,
  isPrev: false,
  nextPage: null,
};
const page = (...data: unknown[]) => ({ data, pagination });

const submission = {
  id: "s1",
  submission_type: "MUMENT",
  title: "Sprint 5",
  description: "Our sprint",
  status: "DRAFT",
  drive_url: null,
  details: { theme: "Web", start_date: "2026-11-01", ig_ids: [], igs: [] },
  members: [{ ...user, user_type: "CORE_TEAM", contribution_type: null }],
  linked_record: null,
  points: null,
  latest_review: { note: null, reviewed_at: null, reviewed_by: null },
  created_by: user,
  created_at: NOW,
  updated_at: NOW,
  allowed_actions: { edit: true, delete: true, submit: true },
};
const lcSubmission = {
  ...submission,
  id: "lc1",
  submission_type: "LC",
  title: "Meeting A",
  details: { program_type: "LC_SESSION", circle_meeting_id: "a" },
  members: [],
  linked_record: { type: "CIRCLE_MEETING", id: "a", title: "Meeting A" },
};
const meetingB = {
  id: "b",
  title: "Meeting B",
  meet_time: NOW,
  circle: { id: "w1", title: "Web circle" },
  prefill: {
    description: null,
    details: { program_type: "LC_SESSION", circle_meeting_id: "b" },
  },
};
const review = {
  ...submission,
  status: "SUBMITTED",
  can_review: true,
  campus,
  timeline: [],
  duplicate_warnings: [
    { id: "s2", title: "Sprint 4", status: "APPROVED", reason: "SAME_TITLE" },
  ],
  allowed_actions: {
    approve: true,
    request_changes: true,
    reject: true,
    revoke: false,
  },
};
const task = {
  id: "t1",
  title: "Tree planting 5",
  description: "Plant 50 trees",
  deliverables: "Photos",
  start_date: "2026-12-26",
  end_date: "2027-01-20",
  status: "ACTIVE",
  created_at: NOW,
  updated_at: NOW,
  submission_count: 1,
  approved_campus_count: 0,
};

const calls: {
  method: string;
  path: string;
  search: string;
  body: unknown;
}[] = [];
const json = (status: number, response: unknown, message: unknown = {}) =>
  new Response(
    JSON.stringify({
      hasError: status >= 400,
      statusCode: status,
      message,
      response,
    }),
    { status, headers: { "Content-Type": "application/json" } },
  );

function answer(method: string, path: string, search: string): Response {
  if (path.endsWith("/submissions/lc1/")) return json(200, lcSubmission);
  if (path.endsWith("/linkable/circle-meetings/")) {
    return json(200, search.includes("Meeting") ? page(meetingB) : page());
  }
  if (path.endsWith("/weekly-karma/")) return json(200, {});
  if (path.endsWith("/campus-details/")) {
    return json(200, { org_id: "c1", college_name: "ABC College" });
  }
  if (path.endsWith("/s1/submit/")) {
    return json(
      400,
      {},
      {
        general: ["Fix the errors."],
        drive_url: "Add a Drive link.",
        details: { end_date: ["Add an end date."] },
        members: { 0: { muid: ["Not a member of your campus."] } },
      },
    );
  }
  if (path.endsWith("/request-changes/")) {
    return json(200, { id: "s1", status: "CHANGES_REQUESTED" });
  }
  if (path.endsWith("/submissions/s1/timeline/"))
    return json(200, { data: [] });
  if (path.endsWith("/submissions/s1/")) return json(200, submission);
  if (path.endsWith("/submissions/")) {
    return method === "POST"
      ? json(200, {
          id: "new1",
          status: "DRAFT",
          submission_type: "MUMENT",
          title: "x",
        })
      : json(
          200,
          page({
            ...submission,
            title: "Tree planting 5",
            review_note: null,
          }),
        );
  }
  if (path.endsWith("/review/s1/")) return json(200, review);
  if (path.endsWith("/review/")) {
    return json(
      200,
      page({ ...review, is_resubmission: false, submitted_at: NOW }),
    );
  }
  if (path.endsWith("/cvp/tasks/t1/")) {
    return json(200, {
      ...task,
      campuses: [
        { campus, submission_id: "s1", status: "SUBMITTED", updated_at: NOW },
      ],
    });
  }
  if (path.endsWith("/cvp/tasks/")) return json(200, page(task));
  if (path.endsWith("/logs/")) {
    return json(
      200,
      page({
        id: "l1",
        action_type: "CAMPUS_POINTS_REVERSE",
        entity_name: "campus_submission",
        entity_id: "s1",
        old_data: { status: "APPROVED" },
        new_data: { status: "REVOKED" },
        remarks: "Photos were reused.",
        actor: user,
        created_at: NOW,
      }),
    );
  }
  // Interest groups, campus overview, leaderboard: not what is tested here.
  return json(404, {}, { general: ["Not found"] });
}

function show(view: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(<QueryClientProvider client={client}>{view}</QueryClientProvider>);
}
const field = (label: string) =>
  screen.getByLabelText(label) as HTMLInputElement;
const sent = (method: string, end: string) =>
  calls.find((c) => c.method === method && c.path.endsWith(end));

beforeEach(() => {
  calls.length = 0;
  replace.mockClear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const method = init.method ?? "GET";
      const { pathname: path, search } = new URL(url, "http://x");
      calls.push({
        method,
        path,
        search,
        body: init.body ? JSON.parse(String(init.body)) : undefined,
      });
      // Slow enough to see the form while a save is running.
      if (method === "POST") await new Promise((done) => setTimeout(done, 100));
      return answer(method, path, search);
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Campus Lead", () => {
  it("lists submissions, keeping a title that looks like a date", async () => {
    show(<SubmissionsView />);
    const link = await screen.findByRole("link", { name: "Tree planting 5" });
    expect(link.getAttribute("href")).toBe("/dashboard/campus/score/s1");
  });

  it("offers the four types, then saves a draft and opens its edit page", async () => {
    show(<NewSubmissionView />);
    expect(screen.getAllByRole("link")).toHaveLength(5);
    cleanup();

    show(<NewSubmissionView type="MUMENT" />);
    fireEvent.change(field("Title"), { target: { value: "Sprint" } });
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/dashboard/campus/score/new1/edit"),
    );
    expect(sent("POST", "/submissions/")?.body).toMatchObject({
      submission_type: "MUMENT",
      title: "Sprint",
      members: [],
    });
  });

  it("locks the form while saving and can't create the draft twice", async () => {
    show(<NewSubmissionView type="MUMENT" />);
    fireEvent.change(field("Title"), { target: { value: "Sprint" } });
    const save = screen.getByRole("button", { name: "Save draft" });
    fireEvent.click(save);
    await waitFor(() => expect(field("Title").matches(":disabled")).toBe(true));
    await waitFor(() => expect(replace).toHaveBeenCalled());
    await waitFor(() =>
      expect(field("Title").matches(":disabled")).toBe(false),
    );
    expect((save as HTMLButtonElement).disabled).toBe(true);
  });

  it("names the newly picked meeting, not the saved one", async () => {
    show(<EditSubmissionView id="lc1" />);
    const [picker] = (await screen.findAllByDisplayValue(
      "Meeting A",
    )) as HTMLInputElement[];
    fireEvent.change(picker, { target: { value: "Meeting B" } });
    fireEvent.click(await screen.findByRole("button", { name: /^Meeting B/ }));
    // The search is cleared, and the unfiltered list doesn't have Meeting B.
    await waitFor(() => expect(picker.value).toMatch(/^Meeting B/));
    await new Promise((r) => setTimeout(r, 400));
    expect(picker.value).toMatch(/^Meeting B/);
    expect(field("Title").value).toBe("Meeting B");
  });

  it("searches the board by name when the campus has no code", async () => {
    show(<SubmissionsView />);
    await waitFor(() =>
      expect(calls.some((c) => c.search.includes("search=ABC"))).toBe(true),
    );
  });

  it.each(["LC", "IP", "CVP"] as const)("shows the %s form", (type) => {
    show(<NewSubmissionView type={type} />);
    expect(field("Title")).toBeTruthy();
  });

  it("saves, submits, and marks every field the API complains about", async () => {
    show(<EditSubmissionView id="s1" />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Submit for review" }),
    );
    expect(await screen.findByText("Add a Drive link.")).toBeTruthy();
    expect(screen.getByText("Add an end date.")).toBeTruthy();
    expect(screen.getByText("Not a member of your campus.")).toBeTruthy();
    expect(sent("PATCH", "/submissions/s1/")).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
  });

  it("shows a submission with the actions the API allows", async () => {
    show(<SubmissionDetailView id="s1" />);
    expect(await screen.findByRole("link", { name: "Edit" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy();
  });
});

describe("Reviewer", () => {
  it("lists the queue and hides the activity log from CAT", async () => {
    show(<ReviewListView isAdmin={false} />);
    expect(await screen.findByText("ABC College")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Activity log" })).toBeNull();
  });

  it("warns about duplicates and needs a note to ask for changes", async () => {
    show(<ReviewDetailView id="s1" />);
    expect(await screen.findByRole("link", { name: "Sprint 4" })).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Revoke approval" }),
    ).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Request changes" }));
    const confirm = screen.getByRole("button", {
      name: "Request changes",
    }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.change(field("Note"), { target: { value: " Add photos " } });
    fireEvent.click(confirm);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(sent("POST", "/review/s1/request-changes/")?.body).toEqual({
      note: "Add photos",
    });
  });

  it("shows volunteer tasks; one with submissions can't be deleted", async () => {
    show(<CvpTasksView isAdmin />);
    expect(
      await screen.findByRole("link", { name: "Tree planting 5" }),
    ).toBeTruthy();
    cleanup();

    show(<CvpTaskDetailView id="t1" />);
    expect(
      await screen.findByRole("link", { name: "ABC College" }),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    // The calendar shows the API's day and sends back the day picked.
    fireEvent.click(
      screen.getByRole("button", { name: "Start date: 26 Dec 2026" }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: /December 28th/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    fireEvent.click(await screen.findByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(sent("PATCH", "/cvp/tasks/t1/")?.body).toMatchObject({
        start_date: "2026-12-28",
        end_date: "2027-01-20",
      }),
    );
  });

  it("explains each log row", async () => {
    show(<LogsView />);
    expect(await screen.findByText("Status: Approved → Revoked")).toBeTruthy();
    expect(screen.getByText("Note: Photos were reused.")).toBeTruthy();
  });
});
