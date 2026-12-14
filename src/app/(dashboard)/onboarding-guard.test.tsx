import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api";
import { OnboardingGuard } from "./onboarding-guard";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  refetch: vi.fn(),
  hasSession: true,
  query: {} as Record<string, unknown>,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
  usePathname: () => "/dashboard/profile",
}));
vi.mock("@/features/auth", () => ({ useUserInfo: () => mocks.query }));
vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  authStore: { isAuthenticated: () => mocks.hasSession },
}));

function failedWith(error: unknown) {
  mocks.query = {
    data: undefined,
    error,
    isLoading: false,
    isError: true,
    isFetching: false,
    refetch: mocks.refetch,
  };
}

function renderGuard() {
  return render(
    <OnboardingGuard>
      <p>page</p>
    </OnboardingGuard>,
  );
}

beforeEach(() => {
  mocks.replace.mockClear();
  mocks.refetch.mockClear();
  mocks.hasSession = true;
});

describe("OnboardingGuard when the user info can't be loaded (issue 0042)", () => {
  it("keeps the session and offers a retry when the refresh couldn't be done", () => {
    failedWith(
      new ApiError(503, "Couldn't renew your session right now.", undefined, {
        kind: "unavailable",
      }),
    );

    renderGuard();

    expect(mocks.replace).not.toHaveBeenCalled();
    expect(screen.queryByText("page")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it("keeps the session on any other failure, such as a 500", () => {
    failedWith(new ApiError(500, "Server error"));

    renderGuard();

    expect(mocks.replace).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /retry/i })).toBeTruthy();
  });

  it("goes to sign-in when the session is over (a 401 after a refused refresh)", () => {
    failedWith(new ApiError(401, "Session expired"));

    renderGuard();

    expect(mocks.replace).toHaveBeenCalledWith("/login");
    expect(screen.queryByRole("button", { name: /retry/i })).toBeNull();
  });

  it("goes to sign-in when there is no session at all", () => {
    mocks.hasSession = false;
    failedWith(
      new ApiError(503, "Couldn't renew", undefined, { kind: "unavailable" }),
    );

    renderGuard();

    expect(mocks.replace).toHaveBeenCalledWith("/login");
  });

  it("waits while the query is still retrying", () => {
    failedWith(
      new ApiError(503, "Couldn't renew", undefined, { kind: "unavailable" }),
    );
    mocks.query.isFetching = true;

    renderGuard();

    expect(mocks.replace).not.toHaveBeenCalled();
  });
});
