"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchCampusScorePage } from "../api";
import { type CampusScoreKeyParams, leaderboardKeys } from "./query-keys";

export function useCampusScoreBoard(
  params: CampusScoreKeyParams,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: leaderboardKeys.campusScore(params),
    queryFn: () => fetchCampusScorePage(params),
    placeholderData: keepPreviousData,
    // A 400 means "no data for this period": retrying can't change it.
    retry: false,
    ...options,
  });
}

/** One campus's row on the all-time board, or null while it has no score. */
export function useCampusScoreRow(campus?: { id?: string; search?: string }) {
  return useQuery({
    // The board has no lookup by id, so search for the campus and match on id.
    // perPage is the API's maximum: a short code can match many colleges.
    queryKey: leaderboardKeys.campusScore({
      search: campus?.search ?? "",
      pageIndex: 1,
      perPage: 1000,
    }),
    queryFn: () =>
      fetchCampusScorePage({
        search: campus?.search ?? "",
        pageIndex: 1,
        perPage: 1000,
      }),
    select: (page) => page.data.find((row) => row.id === campus?.id) ?? null,
    enabled: !!campus?.id && !!campus.search,
  });
}
