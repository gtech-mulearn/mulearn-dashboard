import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  editCollege: vi.fn(),
  info: vi.fn(),
  error: vi.fn(),
}));

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  editCollege: mocks.editCollege,
}));

vi.mock("sonner", () => ({
  toast: { info: mocks.info, error: mocks.error, success: vi.fn() },
}));

import { useEditCollege } from "./use-profile";

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("useEditCollege", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("says a new college waits for the campus to approve it", async () => {
    mocks.editCollege.mockResolvedValue({
      pending: true,
      message:
        "College linked successfully to CET. It waits for the campus to approve it.",
    });
    const { result } = renderHook(() => useEditCollege(), { wrapper });
    await act(() =>
      result.current.mutateAsync({ organization: "o-2", department: "" }),
    );
    expect(mocks.info).toHaveBeenCalledWith(
      "College linked successfully to CET. It waits for the campus to approve it.",
    );
  });

  it("says nothing more for a change that needs no approval", async () => {
    mocks.editCollege.mockResolvedValue({ pending: false, message: "Done" });
    const { result } = renderHook(() => useEditCollege(), { wrapper });
    await act(() =>
      result.current.mutateAsync({ organization: "o-1", department: "d" }),
    );
    expect(mocks.info).not.toHaveBeenCalled();
  });
});
