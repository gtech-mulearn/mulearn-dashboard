import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/errors";

const { registerMutate, verifyTokens, basicEmail, toastError, push } =
  vi.hoisted(() => ({
    registerMutate: vi.fn(),
    verifyTokens: [] as string[],
    basicEmail: { value: "asha@example.com" },
    toastError: vi.fn(),
    push: vi.fn(),
  }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: toastError, info: vi.fn() },
}));

vi.mock("@/lib/auth", () => ({
  authStore: { clearTempToken: vi.fn().mockResolvedValue(undefined) },
}));

vi.mock("@/features/onboarding", () => ({
  useCollegeSearch: () => ({ data: [], isFetching: false }),
  useDepartmentSearch: () => ({ data: [], isFetching: false }),
  useCompanies: () => ({ data: [], isLoading: false }),
  useCommunities: () => ({ data: [], isLoading: false }),
  useRoles: () => ({ getRoleId: () => "role-student" }),
  useCreateOrganization: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSelectOrganization: () => ({
    mutateAsync: vi.fn().mockResolvedValue({}),
    isPending: false,
  }),
}));

// Stand-ins for each step. The details form is an uncontrolled input, so it
// loses what was typed only if the step is unmounted.
vi.mock("@/features/auth", () => ({
  RegisterForm: ({
    onSubmit,
  }: {
    onSubmit: (values: {
      fullName: string;
      email: string;
      password: string;
    }) => void;
  }) => (
    <button
      type="button"
      onClick={() =>
        onSubmit({
          fullName: "Asha Nair",
          email: basicEmail.value,
          password: "pw-123456",
        })
      }
    >
      Continue
    </button>
  ),
  RegisterRoleSelection: ({
    onSubmit,
    onBack,
  }: {
    onSubmit: (role: string) => void;
    onBack?: () => void;
  }) => (
    <div>
      <button type="button" onClick={() => onSubmit("student")}>
        Student
      </button>
      {onBack ? (
        <button type="button" onClick={onBack}>
          Back
        </button>
      ) : null}
    </div>
  ),
  RegisterRoleDetails: ({
    onSubmit,
  }: {
    onSubmit: (values: { college: string }) => void;
  }) => (
    <div>
      <input aria-label="College" />
      <button type="button" onClick={() => onSubmit({ college: "c-1" })}>
        Create account
      </button>
    </div>
  ),
  useRegister: () => ({ mutateAsync: registerMutate, isPending: false }),
  useCompanyRegister: () => ({ mutateAsync: vi.fn(), isPending: false }),
  buildCompanySignupPayload: vi.fn(),
  CompanySignupRequestSchema: { safeParse: vi.fn() },
}));

vi.mock(
  "@/features/email-verification/components/signup-email-verify-step",
  () => ({
    SignupEmailVerifyStep: ({
      onVerified,
    }: {
      onVerified: (token: string) => void;
    }) => (
      <button
        type="button"
        onClick={() => onVerified(verifyTokens.shift() ?? "tok-x")}
      >
        Enter code
      </button>
    ),
  }),
);

import { RegisterClient } from "./register-client";

// mulearn-rs answers a signup without a valid proof with this refusal
// (docs/modules/accounts/signup.md, step 2).
const verificationRequired = () =>
  new ApiError(400, "Please verify your email address to continue.", {
    hasError: true,
    statusCode: 400,
    message: {
      general: ["Please verify your email address to continue."],
      error_code: "email_verification_required",
    },
    response: {},
  });

const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

describe("RegisterClient", () => {
  beforeEach(() => {
    registerMutate.mockReset();
    toastError.mockReset();
    verifyTokens.splice(0, verifyTokens.length, "tok-1", "tok-2");
    basicEmail.value = "asha@example.com";
  });

  it("verifies the email before the role step and sends the token", async () => {
    render(<RegisterClient />);
    click("Continue");
    expect(screen.queryByRole("button", { name: "Student" })).toBeNull();
    click("Enter code");
    click("Student");
    registerMutate.mockResolvedValueOnce({ tokens: {}, userInfo: {} });
    click("Create account");
    await waitFor(() => expect(registerMutate).toHaveBeenCalledTimes(1));
    expect(registerMutate.mock.calls[0][0]).toMatchObject({
      user: { email: "asha@example.com", password: "pw-123456" },
      email_verification_token: "tok-1",
    });
    expect(registerMutate.mock.calls[0][0]).not.toHaveProperty("tempToken");
  });

  it("re-verifies an expired email without losing the details form", async () => {
    render(<RegisterClient />);
    click("Continue");
    click("Enter code");
    click("Student");
    fireEvent.change(screen.getByLabelText("College"), {
      target: { value: "Model Engineering College" },
    });

    registerMutate.mockRejectedValueOnce(verificationRequired());
    click("Create account");

    // A fresh code is requested over the form, and what was typed survives.
    expect(
      await screen.findByRole("button", { name: "Enter code" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("College")).toHaveValue(
      "Model Engineering College",
    );
    expect(toastError).not.toHaveBeenCalled();

    // Once confirmed, the next submit carries the new token.
    click("Enter code");
    registerMutate.mockResolvedValueOnce({ tokens: {}, userInfo: {} });
    click("Create account");
    await waitFor(() => expect(registerMutate).toHaveBeenCalledTimes(2));
    expect(registerMutate.mock.calls[0][0]).toMatchObject({
      email_verification_token: "tok-1",
    });
    expect(registerMutate.mock.calls[1][0]).toMatchObject({
      email_verification_token: "tok-2",
    });
  });

  it("keeps the proof when the same email comes back, and drops it for another", () => {
    render(<RegisterClient />);
    click("Continue");
    click("Enter code");
    click("Back");
    click("Continue");
    // Same address (case aside): straight to the role step.
    expect(screen.getByRole("button", { name: "Student" })).toBeInTheDocument();

    click("Back");
    basicEmail.value = "other@example.com";
    click("Continue");
    expect(
      screen.getByRole("button", { name: "Enter code" }),
    ).toBeInTheDocument();
  });

  it("skips the code for a Google signup and sends its tempToken instead", async () => {
    render(
      <RegisterClient
        initialTempToken="google-temp"
        email="asha@example.com"
        fullName="Asha Nair"
      />,
    );
    click("Student");
    registerMutate.mockRejectedValueOnce(verificationRequired());
    click("Create account");
    await waitFor(() => expect(registerMutate).toHaveBeenCalledTimes(1));
    expect(registerMutate.mock.calls[0][0]).toMatchObject({
      tempToken: "google-temp",
    });
    expect(registerMutate.mock.calls[0][0]).not.toHaveProperty(
      "email_verification_token",
    );
    // Google did not vouch for the address: no code dialog, an explanation.
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("button", { name: "Enter code" })).toBeNull();
  });
});
