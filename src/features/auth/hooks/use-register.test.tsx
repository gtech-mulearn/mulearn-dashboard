import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/errors";

const { registerUser, toastError } = vi.hoisted(() => ({
  registerUser: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("sonner", () => ({ toast: { error: toastError, success: vi.fn() } }));
vi.mock("@/lib/auth", () => ({ authStore: { setTokens: vi.fn() } }));
vi.mock("../api", () => ({
  registerUser,
  fetchUserInfo: vi.fn(),
  companySignup: vi.fn(),
  updateCompanyRegistration: vi.fn(),
}));

import { useRegister } from "./use-register";

const refusal = (code: string, text: string) =>
  new ApiError(400, text, {
    hasError: true,
    statusCode: 400,
    message: { general: [text], error_code: code },
    response: {},
  });

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const body = {
  user: { full_name: "Asha", email: "asha@example.com", password: "pw" },
};

describe("useRegister", () => {
  beforeEach(() => {
    registerUser.mockReset();
    toastError.mockReset();
  });

  it("leaves an expired email proof to the signup page, without a toast", async () => {
    registerUser.mockRejectedValue(
      refusal(
        "email_verification_required",
        "Please verify your email address to continue.",
      ),
    );
    const { result } = renderHook(() => useRegister(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync(body)).rejects.toBeInstanceOf(
        ApiError,
      );
    });
    expect(toastError).not.toHaveBeenCalled();
  });

  it("toasts any other refusal", async () => {
    registerUser.mockRejectedValue(
      refusal("other", "user with this email already exists."),
    );
    const { result } = renderHook(() => useRegister(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync(body)).rejects.toBeInstanceOf(
        ApiError,
      );
    });
    expect(toastError).toHaveBeenCalledWith(
      "user with this email already exists.",
    );
  });
});
