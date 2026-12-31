import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, it, vi } from "vitest";
import { fetchCampusScorePage } from "../api";
import { useCampusScoreBoard } from "./use-campus-score";

vi.mock("../api", () => ({ fetchCampusScorePage: vi.fn() }));

it("keeps rows while paging, but not when the period changes", async () => {
  const pageOne = { data: [], pagination: {} };
  vi.mocked(fetchCampusScorePage)
    .mockResolvedValueOnce(pageOne as never)
    .mockReturnValue(new Promise(() => {}));
  const client = new QueryClient();
  const base = { search: "", pageIndex: 1, perPage: 20 };
  const { result, rerender } = renderHook(useCampusScoreBoard, {
    initialProps: base as Parameters<typeof useCampusScoreBoard>[0],
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  await waitFor(() => expect(result.current.data).toEqual(pageOne));

  rerender({ ...base, pageIndex: 2 });
  expect(result.current.data).toEqual(pageOne);
  rerender({ ...base, year: 2026 });
  expect(result.current.data).toBeUndefined();
  expect(result.current.isLoading).toBe(true);
});
