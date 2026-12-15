/**
 * Manage interest groups query keys (issue 0037). Impact projects keep their own factory,
 * `impactProjectsKeys` in ./impact-projects-query-keys.
 *
 * Each key is the array the hooks used before this factory, so cached data and invalidations
 * still match. A list's prefix key (`adminGroups()`) invalidates every page and filter of it.
 */
export type AdminGroupListParams = {
  page: number;
  perPage: number;
  search: string;
  sortBy: string;
};

export type IgRequestListParams = {
  pageIndex: number;
  perPage: number;
  search: string;
  status: string;
  sortBy: string;
};

export const manageIgKeys = {
  adminGroups: () => ["admin-interest-groups"] as const,
  adminGroupList: (params: AdminGroupListParams) =>
    ["admin-interest-groups", params] as const,

  // The same prefix as igRequestKeys.all in features/ig-requests, so a change made in either
  // view refreshes both.
  igRequests: () => ["ig-requests"] as const,
  igRequestList: (params: IgRequestListParams) =>
    ["ig-requests", params] as const,

  communityPartners: (igId: string) => ["community-partners", igId] as const,
};
