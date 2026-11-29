import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  type ShellData,
  useShellData,
} from "@/components/dashboard/shell-data";
import { useCompanyAccess, useCompanyProfile } from "@/features/company-jobs";
import { useMentorApplicationStatus } from "@/features/mentor";
import { usePermissions } from "@/hooks/use-permissions";
import { ROLES } from "@/lib/auth/roles";
import { DashboardShellData } from "./dashboard-shell-data";

vi.mock("@/hooks/use-permissions", () => ({ usePermissions: vi.fn() }));
vi.mock("@/features/company-jobs", () => ({
  useCompanyAccess: vi.fn(),
  useCompanyProfile: vi.fn(),
}));
vi.mock("@/features/mentor", () => ({ useMentorApplicationStatus: vi.fn() }));

function signIn(roles: string[]) {
  vi.mocked(usePermissions).mockReturnValue({
    roles,
    hasRole: (allowed: readonly string[]) =>
      allowed.some((r) => roles.includes(r)),
  } as never);
}

function shellData(): ShellData {
  let seen: ShellData | undefined;
  function Probe() {
    seen = useShellData();
    return null;
  }
  render(
    <DashboardShellData>
      <Probe />
    </DashboardShellData>,
  );
  if (!seen) throw new Error("the probe didn't render");
  return seen;
}

beforeEach(() => {
  vi.mocked(useCompanyAccess).mockReturnValue({
    role: null,
    isLoading: false,
  } as never);
  vi.mocked(useCompanyProfile).mockReturnValue({ profile: undefined } as never);
  vi.mocked(useMentorApplicationStatus).mockReturnValue({
    data: undefined,
    isLoading: false,
  } as never);
});

describe("DashboardShellData", () => {
  it("fetches neither the company profile nor the mentor status for a student", () => {
    signIn([ROLES.STUDENT]);

    const data = shellData();

    expect(useCompanyProfile).toHaveBeenCalledWith({ enabled: false });
    expect(useMentorApplicationStatus).toHaveBeenCalledWith(false);
    expect(data).toEqual({
      companyAccess: null,
      companyAccessLoading: false,
      companyProfile: undefined,
      isMentorVerified: false,
      mentorStatusLoading: false,
    });
  });

  it("fetches the company profile only for the Company role, the owner", () => {
    signIn([ROLES.COMPANY]);
    const profile = {
      name: "Acme",
      logo: "https://x/logo.png",
      status: "pending",
    };
    vi.mocked(useCompanyAccess).mockReturnValue({
      role: "owner",
      isLoading: false,
    } as never);
    vi.mocked(useCompanyProfile).mockReturnValue({ profile } as never);

    const data = shellData();

    expect(useCompanyProfile).toHaveBeenCalledWith({ enabled: true });
    expect(data.companyAccess).toBe("owner");
    expect(data.companyProfile).toBe(profile);
  });

  it("passes on co-admin access without fetching the profile", () => {
    signIn([ROLES.STUDENT]);
    vi.mocked(useCompanyAccess).mockReturnValue({
      role: "co_admin",
      isLoading: false,
    } as never);

    const data = shellData();

    expect(useCompanyProfile).toHaveBeenCalledWith({ enabled: false });
    expect(data.companyAccess).toBe("co_admin");
    expect(data.companyProfile).toBeUndefined();
  });

  it("passes on company access while it is still settling", () => {
    signIn([ROLES.STUDENT]);
    vi.mocked(useCompanyAccess).mockReturnValue({
      role: null,
      isLoading: true,
    } as never);

    const data = shellData();

    expect(data.companyAccess).toBeNull();
    expect(data.companyAccessLoading).toBe(true);
  });

  it("marks an approved mentor verified", () => {
    signIn([ROLES.MENTOR]);
    vi.mocked(useMentorApplicationStatus).mockReturnValue({
      data: { status: "APPROVED" },
      isLoading: false,
    } as never);

    const data = shellData();

    expect(useMentorApplicationStatus).toHaveBeenCalledWith(true);
    expect(data.isMentorVerified).toBe(true);
  });

  it("doesn't mark a pending mentor verified, and reports the status loading", () => {
    signIn([ROLES.MENTOR]);
    vi.mocked(useMentorApplicationStatus).mockReturnValue({
      data: { status: "PENDING" },
      isLoading: true,
    } as never);

    const data = shellData();

    expect(data.isMentorVerified).toBe(false);
    expect(data.mentorStatusLoading).toBe(true);
  });

  it("ignores the mentor status query's loading state for someone who isn't a mentor", () => {
    signIn([ROLES.STUDENT]);
    // A disabled query reports isLoading false in TanStack Query v5, but don't rely on it.
    vi.mocked(useMentorApplicationStatus).mockReturnValue({
      data: { status: "APPROVED" },
      isLoading: true,
    } as never);

    const data = shellData();

    expect(data.isMentorVerified).toBe(false);
    expect(data.mentorStatusLoading).toBe(false);
  });
});
