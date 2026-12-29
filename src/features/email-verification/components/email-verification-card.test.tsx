import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getEmailVerificationStatus } = vi.hoisted(() => ({
  getEmailVerificationStatus: vi.fn(),
}));

vi.mock("../api/email-verification.api", () => ({
  getEmailVerificationStatus,
  sendSignupCode: vi.fn(),
  verifySignupCode: vi.fn(),
  requestEmailVerification: vi.fn(),
  confirmEmailVerification: vi.fn(),
  requestEmailChange: vi.fn(),
  confirmEmailChange: vi.fn(),
}));

import { EmailVerificationCard } from "./email-verification-card";

const status = (verified: boolean, hasPassword = true) => ({
  email: "asha@example.com",
  verified,
  verified_at: verified ? "2026-12-27T10:00:00Z" : null,
  via: verified ? "signup" : null,
  has_password: hasPassword,
});

function renderCard() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <EmailVerificationCard />
    </QueryClientProvider>,
  );
}

describe("EmailVerificationCard", () => {
  beforeEach(() => {
    getEmailVerificationStatus.mockReset();
  });

  it("offers to verify an unverified address and to change it", async () => {
    getEmailVerificationStatus.mockResolvedValue(status(false));
    renderCard();
    expect(await screen.findByText("asha@example.com")).toBeInTheDocument();
    expect(screen.getByText("Not verified")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Verify email" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Change email" }),
    ).toBeInTheDocument();
  });

  it("shows a verified address with only the change action", async () => {
    getEmailVerificationStatus.mockResolvedValue(status(true));
    renderCard();
    expect(await screen.findByText("Verified")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Verify email" }),
    ).not.toBeInTheDocument();
  });

  it("asks a password-less account for no password when changing", async () => {
    getEmailVerificationStatus.mockResolvedValue(status(true, false));
    renderCard();
    fireEvent.click(
      await screen.findByRole("button", { name: "Change email" }),
    );
    expect(await screen.findByLabelText("New email")).toBeInTheDocument();
    expect(screen.queryByLabelText("Current password")).not.toBeInTheDocument();
  });

  it("offers a retry when the status cannot load", async () => {
    getEmailVerificationStatus.mockRejectedValue(new Error("down"));
    renderCard();
    expect(
      await screen.findByText("We couldn't load your email settings."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(getEmailVerificationStatus).toHaveBeenCalledTimes(2);
  });
});
