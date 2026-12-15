"use client";

import { useQuery } from "@tanstack/react-query";
import { isForbidden, queryRetry } from "@/api/query-retry";
import { fetchTaskLevels } from "../api/task-levels.api";
import { taskLevelKeys } from "./query-keys";

const no403Retry = queryRetry(2, isForbidden);

export function useTaskLevels() {
  return useQuery({
    queryKey: taskLevelKeys.list(),
    queryFn: fetchTaskLevels,
    staleTime: 10 * 60 * 1000, // levels change rarely
    retry: no403Retry,
  });
}
