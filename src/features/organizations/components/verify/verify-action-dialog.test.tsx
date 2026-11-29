import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UnverifiedOrgItem } from "../../schemas/verification.schema";

const { useOrgsList } = vi.hoisted(() => ({ useOrgsList: vi.fn() }));
vi.mock("../../hooks/use-organizations", () => ({ useOrgsList }));
vi.mock("../../hooks/use-verification", () => {
  const mutation = { mutate: vi.fn(), isPending: false };
  return { useVerifyOrganization: () => mutation };
});
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { VerifyActionDialog } from "./verify-action-dialog";

const org: UnverifiedOrgItem = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  title: "Govt. Engineering College, Somewhere",
  org_type: "College",
  graduation_year: 2027,
  department: "Computer Science",
  created_by: "Ravi",
  created_by_muid: "ravi@mulearn",
  created_by_email: "ravi@example.com",
  created_at: "2026-09-24T12:00:00Z",
} as UnverifiedOrgItem;

const lastParams = () => useOrgsList.mock.calls.at(-1)?.[0];

describe("VerifyActionDialog — destination organization picker", () => {
  beforeEach(() => {
    useOrgsList.mockReset();
    useOrgsList.mockReturnValue({
      data: {
        data: [{ id: "org-1", title: "GEC Somewhere", code: "GECS" }],
      },
      isLoading: false,
      isFetching: false,
    });
  });

  it("asks for at most 100 organizations", () => {
    render(
      <VerifyActionDialog isOpen onClose={vi.fn()} org={org} mode="approve" />,
    );
    for (const [params] of useOrgsList.mock.calls) {
      expect(params.perPage).toBeLessThanOrEqual(100);
    }
    expect(lastParams()).toMatchObject({
      pageIndex: 1,
      search: "",
      org_type: "College",
      enabled: true,
    });
  });

  it("searches through the backend, debounced, as the reviewer types", async () => {
    render(
      <VerifyActionDialog isOpen onClose={vi.fn()} org={org} mode="approve" />,
    );
    const input = screen.getByPlaceholderText(
      "Select destination organization",
    );
    fireEvent.change(input, { target: { value: "Some" } });

    // Not sent on the keystroke itself...
    expect(lastParams().search).toBe("");
    // ...but once typing pauses.
    await waitFor(() => expect(lastParams().search).toBe("Some"));
    expect(lastParams().perPage).toBeLessThanOrEqual(100);
  });

  it("doesn't load organizations for a rejection", () => {
    render(
      <VerifyActionDialog isOpen onClose={vi.fn()} org={org} mode="reject" />,
    );
    expect(lastParams().enabled).toBe(false);
  });
});
