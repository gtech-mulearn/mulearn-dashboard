import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getAdminInterestGroups: vi.fn(),
  getIgRequests: vi.fn(),
  updateInterestGroup: vi.fn(),
  partialUpdateInterestGroup: vi.fn(),
  updateIgRequestStatus: vi.fn(),
  toast: { error: vi.fn(), success: vi.fn() },
}));

vi.mock("../api/manage-ig.api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api/manage-ig.api")>()),
  getAdminInterestGroups: mocks.getAdminInterestGroups,
  getIgRequests: mocks.getIgRequests,
  updateInterestGroup: mocks.updateInterestGroup,
  partialUpdateInterestGroup: mocks.partialUpdateInterestGroup,
  updateIgRequestStatus: mocks.updateIgRequestStatus,
}));
vi.mock("sonner", () => ({ toast: mocks.toast }));

import { manageIgKeys } from "./query-keys";
import { useEditInterestGroup } from "./use-edit-interest-group";
import { useIGRequests } from "./use-ig-requests";
import { useInterestGroupsAdmin } from "./use-manage-ig";

const adminPage = { page: 2, perPage: 10, search: "web", sortBy: "" };
const requestPage = {
  pageIndex: 1,
  perPage: 10,
  search: "",
  status: "requested",
  sortBy: "",
};
// Cached by other views: the interest group pages and the ig-requests feature's list.
const igDetail = ["interest-groups", "detail", "ig1"];
const igRequestsFeatureList = ["ig-requests", "list", { page: 1 }];
const partners = ["community-partners", "ig1"];

function setup<T>(useHook: () => T) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  for (const key of [
    manageIgKeys.adminGroupList(adminPage),
    manageIgKeys.igRequestList(requestPage),
    igDetail,
    igRequestsFeatureList,
    partners,
  ]) {
    client.setQueryData(key, { cached: true });
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, ...renderHook(useHook, { wrapper }) };
}

function invalidated(client: QueryClient, key: readonly unknown[]) {
  return client.getQueryState(key)?.isInvalidated ?? false;
}

describe("manage-ig query keys", () => {
  it("are the arrays the hooks used before the factory, so cached data still matches", () => {
    expect(manageIgKeys.adminGroupList(adminPage)).toEqual([
      "admin-interest-groups",
      adminPage,
    ]);
    expect(manageIgKeys.igRequestList(requestPage)).toEqual([
      "ig-requests",
      requestPage,
    ]);
    expect(manageIgKeys.communityPartners("ig1")).toEqual(partners);
  });
});

describe("editing an interest group refreshes the views that show it", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAdminInterestGroups.mockResolvedValue({
      data: [],
      pagination: { count: 0, totalPages: 0 },
    });
    mocks.getIgRequests.mockResolvedValue({
      data: [],
      pagination: { count: 0 },
    });
  });

  it("from the admin table: every admin page and the group's own page", async () => {
    mocks.updateInterestGroup.mockResolvedValueOnce({});
    const { client, result } = setup(() => useInterestGroupsAdmin());

    await result.current.updateInterestGroup("ig1", { name: "Web" } as never);

    expect(invalidated(client, ["admin-interest-groups", adminPage])).toBe(
      true,
    );
    expect(invalidated(client, igDetail)).toBe(true);
    expect(invalidated(client, partners)).toBe(false);
  });

  it("from the group's page: the interest group pages and the admin table", async () => {
    mocks.partialUpdateInterestGroup.mockResolvedValueOnce({});
    const { client, result } = setup(() => useEditInterestGroup());

    await result.current.editInterestGroup({
      id: "ig1",
      data: { description: "New" },
    });

    expect(invalidated(client, ["admin-interest-groups", adminPage])).toBe(
      true,
    );
    expect(invalidated(client, igDetail)).toBe(true);
  });

  it("a request's status: this list and the ig-requests feature's list", async () => {
    mocks.updateIgRequestStatus.mockResolvedValueOnce({});
    const { client, result } = setup(() => useIGRequests());
    await waitFor(() => expect(mocks.getIgRequests).toHaveBeenCalled());

    await result.current.updateStatus("r1", "active");

    expect(invalidated(client, ["ig-requests", requestPage])).toBe(true);
    expect(invalidated(client, igRequestsFeatureList)).toBe(true);
    expect(invalidated(client, ["admin-interest-groups", adminPage])).toBe(
      false,
    );
  });
});
