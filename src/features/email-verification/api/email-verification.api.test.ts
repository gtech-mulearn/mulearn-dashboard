import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The real gateway runs; only fetch and the mismatch logger are stubbed.
const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  logSchemaMismatch: vi.fn(),
}));
vi.mock("@/api/errors", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/errors")>()),
  logSchemaMismatch: mocks.logSchemaMismatch,
}));

import {
  confirmEmailChange,
  confirmEmailVerification,
  getEmailVerificationStatus,
  requestEmailChange,
  requestEmailVerification,
  sendSignupCode,
  verifySignupCode,
} from "./email-verification.api";

const BASE = "http://localhost:8000";
const sent = { expires_in: 600, resend_after: 60, sent_to: "a•••@example.com" };

function respondWith(response: unknown) {
  mocks.fetch.mockResolvedValueOnce(
    new Response(
      JSON.stringify({
        hasError: false,
        statusCode: 200,
        message: { general: [] },
        response,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ),
  );
}

function lastCall(): { url: string; init: RequestInit } {
  const [url, init] = mocks.fetch.mock.calls.at(-1) as [string, RequestInit];
  return { url, init };
}

function lastBody(): unknown {
  return JSON.parse(String(lastCall().init.body));
}

function lastHeaders(): Record<string, string> {
  return lastCall().init.headers as Record<string, string>;
}

// Routes and bodies of mulearn-rs crates/email_verification/src/lib.rs.
describe("email verification API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mocks.fetch);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("mails a signup code without a login", async () => {
    respondWith(sent);
    await expect(sendSignupCode("asha@example.com")).resolves.toEqual(sent);
    expect(lastCall().url).toBe(`${BASE}/api/v1/register/email-code/`);
    expect(lastCall().init.method).toBe("POST");
    expect(lastBody()).toEqual({ email: "asha@example.com" });
    expect(lastHeaders().Authorization).toBeUndefined();
  });

  it("trades a signup code for the token", async () => {
    respondWith({ email_verification_token: "tok", expires_in: 3600 });
    await expect(
      verifySignupCode("asha@example.com", "123456"),
    ).resolves.toEqual({ email_verification_token: "tok", expires_in: 3600 });
    expect(lastCall().url).toBe(`${BASE}/api/v1/register/email-code/verify/`);
    expect(lastBody()).toEqual({ email: "asha@example.com", code: "123456" });
  });

  it("reads the account's status", async () => {
    const status = {
      email: "asha@example.com",
      verified: false,
      verified_at: null,
      via: null,
      has_password: true,
    };
    respondWith(status);
    await expect(getEmailVerificationStatus()).resolves.toEqual(status);
    expect(lastCall().url).toBe(`${BASE}/api/v1/email-verification/status/`);
    expect(lastCall().init.method).toBe("GET");
    expect(mocks.logSchemaMismatch).not.toHaveBeenCalled();
  });

  it("asks for and confirms a code for the current address", async () => {
    respondWith({ already_verified: true });
    await expect(requestEmailVerification()).resolves.toEqual({
      already_verified: true,
    });
    expect(lastCall().url).toBe(
      `${BASE}/api/v1/email-verification/verify/request/`,
    );

    respondWith({ verified: true, verified_at: "2026-12-27T10:00:00Z" });
    await confirmEmailVerification("123456");
    expect(lastCall().url).toBe(
      `${BASE}/api/v1/email-verification/verify/confirm/`,
    );
    expect(lastBody()).toEqual({ code: "123456" });
  });

  it("sends the current password with a change only when there is one", async () => {
    respondWith(sent);
    await requestEmailChange("new@example.com", "pw-123456");
    expect(lastCall().url).toBe(
      `${BASE}/api/v1/email-verification/change/request/`,
    );
    expect(lastBody()).toEqual({
      new_email: "new@example.com",
      current_password: "pw-123456",
    });

    respondWith(sent);
    await requestEmailChange("new@example.com");
    expect(lastBody()).toEqual({ new_email: "new@example.com" });
  });

  it("confirms a change with its code", async () => {
    respondWith({ email: "new@example.com", verified: true });
    await expect(confirmEmailChange("654321")).resolves.toEqual({
      email: "new@example.com",
      verified: true,
    });
    expect(lastCall().url).toBe(
      `${BASE}/api/v1/email-verification/change/confirm/`,
    );
    expect(lastBody()).toEqual({ code: "654321" });
  });
});
