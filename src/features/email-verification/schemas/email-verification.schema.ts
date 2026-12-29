/**
 * Email Verification Schemas
 *
 * 📍 src/features/email-verification/schemas/email-verification.schema.ts
 *
 * Payloads of the email verification routes, as mulearn-rs serves them
 * (crates/email_verification/src/{lib,signup,account,change}.rs).
 */

import { z } from "zod";

/** A code was mailed: `{expires_in, resend_after, sent_to}` (lib.rs send_code). */
export const CodeSentSchema = z.object({
  expires_in: z.number(),
  resend_after: z.number(),
  sent_to: z.string(),
});

/** `verify/request/`: a code was mailed, or the address is already proven. */
export const VerifyRequestResultSchema = z.union([
  CodeSentSchema,
  z.object({ already_verified: z.literal(true) }),
]);

/** `register/email-code/verify/`: the signup token (signup.rs). */
export const SignupTokenSchema = z.object({
  email_verification_token: z.string(),
  expires_in: z.number(),
});

/** `status/`: `{email, verified, verified_at, via, has_password}` (account.rs). */
export const EmailVerificationStatusSchema = z.object({
  email: z.string(),
  verified: z.boolean(),
  verified_at: z.string().nullable(),
  via: z.string().nullable(),
  has_password: z.boolean(),
});

/** `verify/confirm/`: `{verified: true, verified_at}` (account.rs). */
export const VerifyConfirmResultSchema = z.object({
  verified: z.literal(true),
  verified_at: z.string().nullable(),
});

/** `change/confirm/`: `{email, verified: true}` (change.rs). */
export const ChangeConfirmResultSchema = z.object({
  email: z.string(),
  verified: z.literal(true),
});

// The api client validates the whole envelope, so wrap each payload.
export const CodeSentResponseSchema = z.object({ response: CodeSentSchema });
export const VerifyRequestResponseSchema = z.object({
  response: VerifyRequestResultSchema,
});
export const SignupTokenResponseSchema = z.object({
  response: SignupTokenSchema,
});
export const EmailVerificationStatusResponseSchema = z.object({
  response: EmailVerificationStatusSchema,
});
export const VerifyConfirmResponseSchema = z.object({
  response: VerifyConfirmResultSchema,
});
export const ChangeConfirmResponseSchema = z.object({
  response: ChangeConfirmResultSchema,
});

export type CodeSent = z.infer<typeof CodeSentSchema>;
export type VerifyRequestResult = z.infer<typeof VerifyRequestResultSchema>;
export type SignupToken = z.infer<typeof SignupTokenSchema>;
export type EmailVerificationStatus = z.infer<
  typeof EmailVerificationStatusSchema
>;
export type VerifyConfirmResult = z.infer<typeof VerifyConfirmResultSchema>;
export type ChangeConfirmResult = z.infer<typeof ChangeConfirmResultSchema>;
