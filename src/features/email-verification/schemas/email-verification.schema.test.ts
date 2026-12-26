import { describe, expect, it } from "vitest";
import {
  ChangeConfirmResultSchema,
  CodeSentSchema,
  EmailVerificationStatusSchema,
  SignupTokenSchema,
  VerifyConfirmResultSchema,
  VerifyRequestResultSchema,
} from "./email-verification.schema";

// Payloads in the shapes mulearn-rs answers
// (crates/email_verification/src/{lib,signup,account,change}.rs).
describe("email verification schemas", () => {
  it("parses a mailed code", () => {
    expect(
      CodeSentSchema.parse({
        expires_in: 600,
        resend_after: 60,
        sent_to: "a•••@example.com",
      }),
    ).toEqual({
      expires_in: 600,
      resend_after: 60,
      sent_to: "a•••@example.com",
    });
  });

  it("parses a verify request as a mailed code or as already verified", () => {
    expect(VerifyRequestResultSchema.parse({ already_verified: true })).toEqual(
      { already_verified: true },
    );
    expect(() =>
      VerifyRequestResultSchema.parse({ already_verified: false }),
    ).toThrow();
  });

  it("parses the signup token", () => {
    expect(
      SignupTokenSchema.parse({
        email_verification_token: "tok",
        expires_in: 3600,
      }).email_verification_token,
    ).toBe("tok");
  });

  it("parses a status without an enforced switch", () => {
    expect(() =>
      EmailVerificationStatusSchema.parse({
        email: "a@b.co",
        verified: false,
        verified_at: null,
        via: null,
        has_password: true,
      }),
    ).not.toThrow();
  });

  it("parses the confirmations", () => {
    expect(
      VerifyConfirmResultSchema.parse({
        verified: true,
        verified_at: "2026-12-27T10:00:00Z",
      }).verified,
    ).toBe(true);
    expect(
      ChangeConfirmResultSchema.parse({ email: "n@b.co", verified: true })
        .email,
    ).toBe("n@b.co");
  });
});
