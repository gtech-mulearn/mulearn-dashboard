# Running the dashboard against the Rust backend

The `rust-migration` branch holds the dashboard changes the Rust backend (`mulearn-rs`) needs. It was made from `origin/dev` at `1e5273c7`. Each item below is one commit; [LEDGER.md](LEDGER.md) lists them with their checks.

The Rust backend keeps Django's wire contract, so most screens need no change. The items below are the places where Rust differs on purpose: a fix, a retired module, or a route Django never had. Each section names the Rust file or document that requires the change. Paths that start with `mulearn-rs/` are in the Rust repository.

## Run the dashboard against a local Rust backend

1. Start the Rust API as its README describes (`mulearn-rs/README.md`, "Run the API locally"). Its script `scripts/serve_rust.sh` serves on the port you give it, for example `8200`, and points the database, Redis, media, push and Discord at local stand-ins.
2. In the dashboard's `.env.local`, point the API at it:

   ```sh
   NEXT_PUBLIC_DJANGO_API_URL=http://127.0.0.1:8200
   ```

3. Run `bun run dev` and open http://localhost:3000.

Rust answers CORS for every origin, as Django does (`mulearn-rs/crates/platform/src/browser.rs`), so the browser can call it from `localhost:3000`.

## Environment variables

| Name | Required | What it does |
|---|---|---|
| `NEXT_PUBLIC_DJANGO_API_URL` | yes | The API origin. Unchanged: it now points at the Rust backend, or at Django for routes not cut over yet. |

## Changes

### D1. Email verification at signup and in Account settings

**What changed.**

- Signup has a code step between the basic details and the role. The dashboard mails a 6-digit code to the address, trades the code for a signup token, and sends the token as `email_verification_token` with `POST register/`. A Google signup sends its `tempToken` and no email token.
- If the token has expired by the time the form is submitted (it lives an hour), Rust refuses with `email_verification_required`. The dashboard keeps everything typed and opens a dialog for a new code. A Google signup that gets the same refusal (Google did not verify the address) is told to sign up with email and a password, because no code can fix it.
- Account settings (`/dashboard/settings/account`) has an Email address card: the address, whether it is verified, a way to verify it, and a way to change it through a code sent to the new address. The current password is asked for only when the account has one.
- The profile page shows a nudge to verify an unverified address.
- Edit Profile shows the email read-only, with a link to Account settings. The profile save no longer sends `email`.
- This is a hand port of the email-verification parts of commit `aa21618e` on `feat/futuremug-sso`. Futuremug, the feature-flag refactor, the grit-meter removal and the auth-admin routes were left out. Copy that named partner apps was reworded.

**Why.** Rust refuses a classic signup without a signup token (`email_verification_required`), and refuses an `email` in the profile edit that names another inbox (`email_change_requires_verification`, W2-REG-36). Only the verified change flow moves an account to a new address.

**Rust source.**

- Routes and answers: `mulearn-rs/docs/modules/email_verification/README.md`, `mulearn-rs/crates/email_verification/src/lib.rs` (routes), `signup.rs`, `account.rs`, `change.rs`.
- Error codes and statuses: `mulearn-rs/crates/email_verification/src/errors.rs`.
- The signup token in `POST register/`: `mulearn-rs/docs/modules/accounts/signup.md` (Request, Cutover).
- The profile edit's refusal: `mulearn-rs/crates/profile/src/account/edit.rs`.
- The masked address in `sent_to`: `address::mask` in `mulearn-rs/crates/email_verification/src/`. The dashboard's `maskEmail` gives the same result and its tests use the Rust doc-test cases.

**Files.**

- New feature: `src/features/email-verification/` (api, schemas, hooks, components, utils, with tests). No `index.ts` barrel.
- `src/api/endpoints.ts` (`register.emailCode`, `register.emailCodeVerify`, `emailVerification.*`), `src/api/errors.ts` (`getApiErrorCode`, `getApiErrorNumber`).
- `src/app/(auth)/register/register-client.tsx`, `src/features/auth/hooks/use-register.ts`, `src/features/auth/schemas/register.schema.ts`.
- `src/app/(dashboard)/dashboard/settings/account/page.tsx`, `src/features/profile/components/edit-profile-modal.tsx`, `src/app/(dashboard)/dashboard/profile/profile-client.tsx`, `src/features/profile/utils/profile-update.utils.ts`.
- `.changeset/email-verification.md`.

**Tests.** `src/features/email-verification/**/*.test.ts(x)` (request URLs and bodies, response shapes, the code input, the verify panel's refusals and cooldown, the change dialog, the card, the nudge, the signup step), `src/api/errors.test.ts`, `src/app/(auth)/register/register-client.test.tsx` (code step before the role, token sent, re-verify keeps the form, Google refusal), `src/features/auth/hooks/use-register.test.tsx`, `src/features/profile/components/edit-profile-modal.test.tsx`, `src/features/profile/utils/profile-update.utils.test.ts` (no `email` in the body).
