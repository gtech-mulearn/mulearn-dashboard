import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  toast: { error: vi.fn(), success: vi.fn() },
}));

vi.mock("@/api/client", () => ({
  apiClient: { get: mocks.get, post: mocks.post },
}));
vi.mock("sonner", () => ({ toast: mocks.toast }));
vi.mock("./use-debounce", () => ({ useDebounce: <T,>(v: T) => v }));

import { useSkillSearch } from "./use-skill-search";

const react = { id: "1", name: "React", code: "REACT" };
const redux = { id: "2", name: "Redux", code: "REDUX" };
const reply = (skills: unknown[]) => ({
  hasError: false,
  statusCode: 200,
  response: { skills },
});

function setup(excludedIds: string[] = []) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useSkillSearch({ excludedIds }), { wrapper });
}

describe("useSkillSearch", () => {
  beforeEach(() => vi.clearAllMocks());

  it("hides excluded skills but still reports an exact match", async () => {
    mocks.get.mockResolvedValue(reply([react, redux]));
    const { result } = setup(["1"]);
    act(() => result.current.handleSearch("react"));
    await waitFor(() => expect(result.current.isSettled).toBe(true));
    expect(result.current.results).toEqual([redux]);
    expect(result.current.hasExactMatch).toBe(true);
  });

  it("refetches cached searches after creating a skill", async () => {
    mocks.get.mockResolvedValueOnce(reply([]));
    const { result } = setup();
    act(() => result.current.handleSearch("vue"));
    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(1));

    const vue = { id: "3", name: "Vue", code: "VUE" };
    mocks.post.mockResolvedValueOnce({ ...reply([]), response: vue });
    mocks.get.mockResolvedValueOnce(reply([vue]));
    await act(async () => {
      expect(await result.current.createSkill("Vue")).toEqual(vue);
    });
    await waitFor(() => expect(result.current.results).toEqual([vue]));
  });

  it("clears results immediately when the input is emptied", async () => {
    mocks.get.mockResolvedValue(reply([react]));
    const { result } = setup();
    act(() => result.current.handleSearch("react"));
    await waitFor(() => expect(result.current.results).toEqual([react]));
    act(() => result.current.handleSearch(""));
    expect(result.current.results).toEqual([]);
  });
});
