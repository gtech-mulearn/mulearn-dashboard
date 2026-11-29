import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { type ShellData, ShellDataProvider, useShellData } from "./shell-data";

const VALUE: ShellData = {
  companyAccess: "co_admin",
  companyAccessLoading: false,
  companyProfile: undefined,
  isMentorVerified: true,
  mentorStatusLoading: false,
};

describe("useShellData", () => {
  it("reads the value the dashboard layout provides", () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ShellDataProvider value={VALUE}>{children}</ShellDataProvider>
    );

    const { result } = renderHook(() => useShellData(), { wrapper });

    expect(result.current).toBe(VALUE);
  });

  it("refuses to run outside the dashboard layout", () => {
    expect(() => renderHook(() => useShellData())).toThrow(
      "useShellData must be used inside ShellDataProvider",
    );
  });
});
