# Running the dashboard against the Rust backend

The `rust-migration` branch holds the dashboard changes the Rust backend (`mulearn-rs`) needs. It was made from `origin/dev` at `1e5273c7`. Each item below is one commit; [LEDGER.md](LEDGER.md) lists them with their checks.

The Rust backend keeps Django's wire contract, so most screens need no change. The items below are the places where Rust differs on purpose: a fix, a retired module, or a route Django never had. Each section names the Rust file or document that requires the change. Paths that start with `mulearn-rs/` are in the Rust repository.

## Run the dashboard against a local Rust backend

1. Start the Rust API as its README describes (`mulearn-rs/README.md`, "Run the API locally"). Its script `scripts/serve_rust.sh` serves on the port you give it, for example `8200`, and points the database, Redis, media, push and Discord at local stand-ins.
2. In the dashboard's `.env.local`, point the API at it and turn on the local-API flag:

   ```sh
   NEXT_PUBLIC_DJANGO_API_URL=http://127.0.0.1:8200
   NEXT_PUBLIC_ALLOW_LOCAL_API=true
   ```

   The flag lets next/image load pictures from the local http backend (D5) and lets the browser call it under the CSP (D6). Without it, an http API is refused. Never set it in a deploy.

3. Run `bun run dev` and open http://localhost:3000.

Rust answers CORS for every origin, as Django does (`mulearn-rs/crates/platform/src/browser.rs`), so the browser can call it from `localhost:3000`.

## Environment variables

| Name | Required | What it does |
|---|---|---|
| `NEXT_PUBLIC_DJANGO_API_URL` | yes | The API origin. Unchanged: it now points at the Rust backend, or at Django for routes not cut over yet. |
| `NEXT_PUBLIC_MEDIA_URL` | no (D5) | The media worker's public base URL (the backend's `MEDIA_PUBLIC_BASE_URL`). When set, next/image may load `<base>/v1/media/**`. The CI and staging workflows do not pass it yet; add it there when the media worker goes live. |
| `NEXT_PUBLIC_ALLOW_LOCAL_API` | no (D5, D6) | `true` (exactly) allows an http API for local development: image patterns for it, `images.dangerouslyAllowLocalIP`, and the CSP changes of D6. Unset in every deploy. |
| `NEXT_PUBLIC_DISCORD_AUTH_URL` | removed (D2) | The Discord authorize URL now comes from the backend. Remove it from Netlify and the GitHub environments. |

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

### D2. Discord connect with a signed `state`

**What changed.**

- The Join Community button on `/dashboard/connect-discord` asks the backend for Discord's authorize URL (`GET register/connect-discord/start/`, with the login) and sends the browser there. Before, it went to the fixed URL in `NEXT_PUBLIC_DISCORD_AUTH_URL`.
- The URL is followed only when it is https on `discord.com` (a strict schema), so a bad answer cannot send the browser anywhere else.
- When Discord sends the user back, the page reads `state` next to `code` and calls `connect-discord/?code=…&state=…`, both URI-encoded. Before, the code went into the URL unencoded and there was no state.
- `NEXT_PUBLIC_DISCORD_AUTH_URL` is removed from `config/env.ts`, `.env.example`, `vitest.config.ts`, the CI and staging workflows and `docs/DEPLOYMENT.md`. Nothing else used it.
- The login and refresh detours already keep the whole query string, `state` included (`src/proxy.ts`, `src/lib/auth/return-path.ts`, and their tests).

**Why.** The Rust backend requires a `state` issued to the caller and valid ten minutes (W2-REG-26), and refuses a missing, foreign or expired one.

**Rust source.** `mulearn-rs/crates/accounts/src/discord.rs` (`start` answers `{url}` built on `https://discord.com/oauth2/authorize`; `connect` reads `code` and `state`), routes in `mulearn-rs/crates/accounts/src/lib.rs`. The cutover note in `mulearn-rs/docs/modules/accounts/README.md` says this route waits for the dashboard.

**Cutover.** Django has no `connect-discord/start/`. Both Discord routes must move to Rust together with this dashboard change, or the button fails.

**Files.** `src/api/endpoints.ts` (`register.connectDiscordStart`), `src/features/connect/api/connect.api.ts`, `src/features/connect/schemas/connect.schema.ts`, `src/features/connect/hooks/use-connect.ts`, `src/app/(dashboard)/dashboard/connect-discord/connect-discord-client.tsx`, `config/env.ts`, `.env.example`, `vitest.config.ts`, `.github/workflows/ci.yml`, `.github/workflows/staging-deploy.yml`, `docs/DEPLOYMENT.md`, `.changeset/discord-connect-state.md`.

**Tests.** `src/features/connect/api/connect.api.test.ts` (the start call carries the login; http, other hosts, look-alike hosts and script URLs are refused; code and state are encoded), `src/app/(dashboard)/dashboard/connect-discord/connect-discord-client.test.tsx` (code and state sent back once; an empty state when Discord sent none; the button asks for the URL; the backend's refusal is shown).

### D3. Zonal and district response shapes

**What changed.**

- The student rows of both dashboards carry no `user_id`; the row key is now the μID (`muid`). College rows carry no `lead_number`, and the Lead Number column is gone from both college tables.
- A member's `karma` and `rank` and a region's `rank` may be `null`: a member without a wallet has neither, and a region without members is not ranked. Student `level` may be `null` too. The schemas accept `null`, and the tables and the Rank card show a dash. Before, the district schema turned `null` into `0` and the zonal card showed `#null`.
- The zonal lead may be `null` (shown as "Not Assigned", as the district lead already was).
- The district tables no longer offer sorting by Rank or Campus Lead. Rust sorts students by `full_name`, `muid`, `karma` or `level` and colleges by `title`, `code` or `level`; any other `sortBy` falls back to id order.

**Why.** `zonal.api.ts` calls `.parse()`, so a response without `user_id` threw and the zonal page could not load. Rust (like Django on dev) sends neither `user_id` nor `lead_number` (W3-ZD-10, owner default C-Q5), and sends `null` where there is no wallet or rank.

**Rust source.** `mulearn-rs/crates/campus/src/region/details.rs` (`body`: zone and district cards), `students.rs` (`HEADER`, `Student::json`), `colleges.rs` (`College::values`, level as text), `top.rs`, `levels.rs`; rules and sort keys in `mulearn-rs/docs/modules/campus/README.md` (Behaviour, W3-ZD-10); the cutover note in `mulearn-rs/docs/slices/wave-3-org-campus-roles.md`.

**Files.** `src/features/zonal/schemas/zonal.schema.ts`, `src/features/zonal/components/zonal-view.tsx`, `src/features/district/schemas/district.schema.ts`, `src/features/district/components/district-dashboard.tsx`, `.changeset/zonal-district-rust-shapes.md`.

**Tests.** `src/features/zonal/schemas/zonal.schema.test.ts` and `src/features/district/schemas/district.schema.test.ts` parse the Rust doc-test answers (null rank, karma, level and lead; no `user_id`; no `lead_number`; the district rank stays `null`, not `0`). `src/features/zonal/components/zonal-view.test.tsx` and `src/features/district/components/district-dashboard.test.tsx` render the pages with those rows: dashes for the unranked region and the member without a wallet, no Lead Number column.

### D4. Admins out of the zonal and district dashboards

**What changed.** `ADMIN` is removed from the `zonal:view` and `district:view` permissions and from `ZONAL_ROLES` and `DISTRICT_ROLES`. Admins no longer see the Zonal and District entries in the sidebar, and the route guard no longer lets them open `/dashboard/zonal` or `/dashboard/district`. An Admin who is also a Zonal or District Campus Lead still gets the page through that role.

**Why.** Each page shows the caller's own zone or district, read from their verified college. The backend lets only a verified, active Zonal (or District) Campus Lead in, as Django's `@role_required` did, so an Admin got a page whose every call answered 403 (owner default C-Q6).

**Rust source.** `mulearn-rs/crates/platform/src/permission_rules.rs` (`zonal.dashboard`: `ZONAL_CAMPUS_LEAD`; `district.dashboard`: `DISTRICT_CAMPUS_LEAD`), `mulearn-rs/docs/modules/campus/README.md` ("Admins are not let in, as in Django"), `mulearn-rs/docs/slices/wave-3-org-campus-roles.md` (C-Q6).

**Files.** `src/lib/auth/permissions.ts`, `src/lib/auth/roles.ts`, `.changeset/zonal-district-no-admin.md`.

**Tests.** `src/lib/nav-groups.test.ts` (an Admin now has only Management, an Admin who is a Mentor has Management and Mentoring, a District Campus Lead sees the District dashboard), `src/lib/auth/route-access.test.ts` (both routes are for their lead only, not for Admins).

### D5. Image hosts for the API's pictures and media

**What changed.**

- `next.config.ts` adds to `images.remotePatterns` the API's origin (from `NEXT_PUBLIC_DJANGO_API_URL`) with the path `/muback-media/**`, and, when `NEXT_PUBLIC_MEDIA_URL` is set, the media worker's origin with `<base path>/v1/media/**`. Only https URLs are added.
- With `NEXT_PUBLIC_ALLOW_LOCAL_API=true`, http URLs are added too, and `images.dangerouslyAllowLocalIP` is set, because next/image refuses 127.0.0.1 and private addresses by default. With the flag unset, `dangerouslyAllowLocalIP` is not set at all.
- The patterns come from a pure helper, `config/api-hosts.ts`, so they can be tested. The existing host list is unchanged.

**Why.** Rust builds picture URLs as `{BE_DOMAIN_NAME}/muback-media/...`, and covers are moving to the media worker at `<MEDIA_PUBLIC_BASE_URL>/v1/media/<id>`. ADR 0015 says the dashboard must add the media host to `images.remotePatterns`, or next/image refuses the new URLs and every cover falls back to the default. A local Rust backend serves pictures over http on 127.0.0.1, which next/image refuses without these settings.

**Rust source.** `mulearn-rs/docs/architecture/wire-contract.md` (picture URLs), `mulearn-rs/docs/modules/platform/media.md`, `mulearn-rs/docs/adr/0015-covers-move-to-r2-media-worker.md` (Consequences), `mulearn-rs/docs/architecture/configuration.md` (`BE_DOMAIN_NAME`, `MEDIA_PUBLIC_BASE_URL`).

**Note.** The pattern assumes `BE_DOMAIN_NAME` is the API's origin, as it is on dev. If a deploy serves pictures from another host, that host still needs its own entry.

**Files.** `config/api-hosts.ts` (new), `next.config.ts`, `.env.example`.

**Tests.** `config/api-hosts.test.ts`: the flag reads only the exact text `true`; https API and media patterns (with a base path); http only with the flag; malformed and non-http URLs ignored. The config was also loaded through Next's own loader (`next/dist/server/config`) with the flag on and off: it validates, and `dangerouslyAllowLocalIP` and the patterns are as described.

### D6. CSP for a local http API

**What changed.** The Content-Security-Policy is built by `contentSecurityPolicy` in `config/api-hosts.ts`. With `NEXT_PUBLIC_ALLOW_LOCAL_API=true` and an http `NEXT_PUBLIC_DJANGO_API_URL`, the API's origin is added to `connect-src` and `img-src`, and `upgrade-insecure-requests` is dropped. In every other case (flag unset, or an https API) the policy is byte for byte the one the dashboard sent before. The other security headers do not change.

**Why.** `connect-src` allowed only `https:`, so the browser blocked every call to `http://127.0.0.1:8200`, and `upgrade-insecure-requests` would turn those calls into https, which a local backend does not serve. Without this, the dashboard cannot run against a local Rust backend at all. This is a development aid; no Rust document requires it.

**Generated headers.** Read from `next.config.ts`'s `headers()`.

Before (any environment), and after with the flag unset or an https API:

```
Content-Security-Policy: default-src 'self' blob: data:; connect-src 'self' blob: data: https:; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https: *; media-src 'self' blob: data: https: *; font-src 'self' data: https:; object-src 'none'; frame-src 'self' blob: data: https:; frame-ancestors 'none'; worker-src 'self' blob: data:; child-src 'self' blob: data:; upgrade-insecure-requests;
```

After, with `NEXT_PUBLIC_ALLOW_LOCAL_API=true` and `NEXT_PUBLIC_DJANGO_API_URL=http://127.0.0.1:8200`:

```
Content-Security-Policy: default-src 'self' blob: data:; connect-src 'self' blob: data: https: http://127.0.0.1:8200; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https: * http://127.0.0.1:8200; media-src 'self' blob: data: https: *; font-src 'self' data: https:; object-src 'none'; frame-src 'self' blob: data: https:; frame-ancestors 'none'; worker-src 'self' blob: data:; child-src 'self' blob: data:;
```

`X-Content-Type-Options`, `Referrer-Policy`, `Strict-Transport-Security`, `Permissions-Policy` and `X-Frame-Options` are the same in all cases.

**Files.** `config/api-hosts.ts`, `next.config.ts`.

**Tests.** `config/api-hosts.test.ts` pins the production policy as a literal string and checks it is returned with the flag off for no API URL, an https API and an http API, and with the flag on for an https API. With the flag on and an http API it checks the two added sources, the dropped `upgrade-insecure-requests`, and that nothing else moves. `localApiOrigin` is checked for https, malformed and missing URLs and the flag off. The config also loads through Next's own loader with the flag on and off.

### D7. Retired Wadhwani courses, OpenGrad and two dead endpoints removed

**What changed.**

- The Courses page (`/dashboard/courses`, titled Learning Hub) and its feature (`src/features/courses/`) are deleted, with its in-page tour step. The page showed only the Wadhwani Foundation section; the OpenGrad section was commented out. No menu entry or link pointed to the page.
- `endpoints.integrations` (the three Wadhwani routes, the Wadhwani sheet URL and the three OpenGrad routes) is removed.
- `endpoints.register.validate` and `validateRegistrationData` are removed. Nothing called the function.
- `endpoints.achievements.auditLogsAll` is removed, and `fetchAuditLogs` always reads `audit/{muid}/`. Its only caller, `useAuditLogs`, runs only with a μID, so the list-everything branch never ran.

**Why.** The owner retired Wadhwani; Rust answers `integrations/wadhwani/...` with the JSON 404, and the ADR asks for the dashboard's Courses calls to be removed. Rust has no OpenGrad integration at all (its integrations crate serves KKEM and QSeverse only). Rust serves no `register/validate/` and no `dashboard/achievement/audit/` list, only `audit/{muid}/`.

**Rust source.** `mulearn-rs/docs/adr/0020-wadhwani-is-retired.md` (Consequences), `mulearn-rs/docs/modules/integrations/README.md`, `mulearn-rs/crates/accounts/src/lib.rs` (register routes, no `validate/`), `mulearn-rs/crates/achievements/src/lib.rs` (`audit/{muid}/`).

**Files.** Deleted: `src/features/courses/**`, `src/app/(dashboard)/dashboard/courses/{page,courses-client}.tsx`. Changed: `src/api/endpoints.ts`, `src/features/tour/steps/pages/student.ts`, `src/features/auth/api/register.api.ts`, `src/features/auth/api/index.ts`, `src/features/auth/index.ts`, `src/features/achievements/api/achievements.api.ts`, `.changeset/remove-retired-courses.md`.

**Tests.** `src/features/achievements/api/audit-logs.api.test.ts` (the log is read from `audit/{muid}/`). The deletions are covered by the typecheck: nothing imports the removed code. The local `.next/types` (git-ignored build output from an older build) still listed the Courses page, so it was regenerated with `bunx next typegen` before the typecheck.

### D8. Retired hackathon access removed

**What changed.** The `/dashboard/hackathon` entry in `src/lib/auth/route-access.ts` and the `hackathons:manage` permission in `src/lib/auth/permissions.ts` are removed. Neither had a page or a caller. Hackathons stay available as events (`event_type` `hackathon`).

**Why.** Nothing calls `api/v1/hackathon/`, and the module is retired in Rust. The ADR names these two dashboard leftovers for removal.

**Rust source.** `mulearn-rs/docs/adr/0035-hackathon-module-retired.md` (Context, Consequences).

**Files.** `src/lib/auth/route-access.ts`, `src/lib/auth/permissions.ts`.

**Tests.** `src/lib/auth/route-access.test.ts` (no route entry and no permission remain).

### Optional 1. Holdings list without `user_id`

**What changed.** `user_id` is optional in `UserAchievementSchema` (`src/features/profile/schemas/achievement.schema.ts`). Nothing in the dashboard reads it.

**Why.** Rust's public holdings list (`dashboard/achievement/list/user/{muid}/`) leaves out the internal `user_id` (W2-IGA-48). The client fell back to the raw data, so the page worked, but every load logged a schema mismatch.

**Rust source.** `mulearn-rs/crates/achievements/src/holders.rs`, `mulearn-rs/docs/modules/achievements/README.md` (W2-IGA-48).

**Tests.** `src/features/profile/schemas/achievement.schema.test.ts` (the Rust list without `user_id` and the Django list with it both parse).

### Optional 2. A college change that waits for the campus

**What changed.** `editCollege` reads `verified` from the change-college answer and returns `{pending, message}`. When `verified` is `false`, `useEditCollege` shows the backend's message as an info toast ("… It waits for the campus to approve it."). A verified change, or Django's answer (no `verified`), shows nothing new.

**Why.** Rust makes a moved or new college membership unverified until the new college's Campus Lead or an Admin approves it, and adds `verified: false` so a client can say so. The profile shows the new college at once, so without the notice the member cannot tell it is pending.

**Rust source.** `mulearn-rs/docs/adr/0028-college-change-waits-for-campus-approval.md`, `mulearn-rs/crates/catalog/src/college_change.rs` (`Answer`, `message`).

**Files.** `src/features/profile/schemas/profile.schema.ts` (`CollegeChangeResponseSchema`), `src/features/profile/api/profile.api.ts`, `src/features/profile/hooks/use-profile.ts`, `.changeset/college-change-pending.md`.

**Tests.** `src/features/profile/api/college-change.api.test.ts` (route, method and body; pending for `verified: false`; not pending for `true` or a missing `verified`), `src/features/profile/hooks/use-edit-college.test.tsx` (the info toast only when pending).

### Fix 1. Company probes read the envelope's status

**What changed.** A new `getApiStatus(error)` in `src/api/errors.ts` returns the envelope's `statusCode` when it is an integer, else the HTTP status. The company probes in `src/features/company-jobs/api/jobs.api.ts` (`isNotFound`, `isDenied`) use it.

**Why.** Django and Rust answer most refusals with HTTP 400 and the real code in the body: `company/profile/` and `company/status/` send `{"statusCode": 404}` with HTTP 400 (`get_failure_response(status_code=404)`). The probes compared `error.status` with 403 and 404, so they never matched. For every signed-in user who is not a company owner, `probeCompanyMembership` threw, React Query kept the query in error and fetched it again on every page (the end-to-end crawl saw one HTTP 400 on each of 130 admin pages). `fetchCompanyProfile` never reached its co-admin and company-mentor fallback either. This happens with Django too; it is not a Rust difference.

**Files.** `src/api/errors.ts`, `src/features/company-jobs/api/jobs.api.ts`, `.changeset/company-probe-envelope-status.md`.

**Tests.** `src/api/errors.test.ts` (`getApiStatus`: envelope first, HTTP fallback, non-integer codes ignored, null for other errors), `src/features/company-jobs/api/company-access-probes.test.ts` (HTTP 400 with statusCode 404 or 403 means "not a member"; a plain 400 still throws), `src/features/company-jobs/api/fetch-company-profile.test.ts` (the co-admin path on HTTP 400 with statusCode 404). Three hand mutants (ignore the envelope, drop the integer check, drop 403) each fail at least one test.

**Not changed.** About 30 other places compare `error.status` with 403 or 404 (mentor, campus, events, problem statements, home). Each needs checking against its backend route before it changes.

### Fix 2. A rejected event no longer breaks Manage Events

**What changed.** `rejected` joins `EventStatus` (`src/features/events/types/events.types.ts`), `EVENT_STATUS_MAP` and `EVENT_STATUS_DOT_STYLES` (`src/features/events/constants/events.constants.ts`) and the list filter schema (`src/features/events/schemas/events.schema.ts`). `EventStatusBadge` shows a status it does not know as plain text in place of reading a missing entry.

**Why.** Django's reject action sets `status = 'rejected'` (`api/dashboard/events/admin_views.py`, `Event.Status.REJECTED` in `db/events.py`), and Rust keeps that. The dashboard's status map had no `rejected` entry, so `EVENT_STATUS_MAP[status].className` threw and the error boundary replaced the whole Manage Events page as soon as one rejected event was in the list. The end-to-end crawl hit it as the admin; the test data holds 24 rejected events, the dev clone none yet. This happens with Django too; it is not a Rust difference.

**Files.** `src/features/events/types/events.types.ts`, `src/features/events/constants/events.constants.ts`, `src/features/events/schemas/events.schema.ts`, `src/features/events/components/event-status-badge.tsx`, `.changeset/event-status-rejected.md`.

**Tests.** `src/features/events/components/event-status-badge.test.tsx` (a rejected event's label and style; an unknown status shown as text). Two hand mutants (no fallback, wrong label) each fail a test.

**Not changed.** The status pills and the `?status=` URL filter on Manage Events still offer no "Rejected" choice.

### Access 1–3. Access control screens

**What changed.** Admins get Access control under Management (`/dashboard/management/access`), built from the access control centre mock and coded against `mulearn-rs/docs/architecture/roles-editor-api.md`:

- **Overview**: role tiles, the last six audit entries, and a link to Check.
- **Roles**: All, System, Access and Labels chips; search; and Create role.
- **Role detail**, in four tabs:
  - **Permissions** groups the grants by area. A rule select offers only the role's `allowed` rules. Pills mark sensitive permissions and draft changes (Adding, Changing, Removing). Bundles tick a set at once. "Preview impact" calls `grants/preview/` and shows who the change reaches before `PUT grants/`. The tab is read-only for the Admins role (`read_only`) and for callers without `access.edit`.
  - **People** lists the holders in pages. Give takes a person, an interest group when the role's scope is `ig` or `ig_campus`, and an optional end time. Take back asks to confirm.
  - **Settings** renames the role and edits its description. Delete is offered only when the role is not locked and nobody holds it.
  - **History** shows the role's audit, with undo.
- **People**: a person's roles with their states, direct grants (give with a required reason, take back) and everything they can do, with the reason for each.
- **Permissions**: the catalogue by area. A sheet lists the roles and people that hold each permission.
- **Check**: a person, a permission and an optional interest group. The answer is Allowed or Not allowed, with the grants that decide it, then everything the person can do.
- **Audit log**: action filters, a sheet with each entry's before and after, and undo.

The mock's Places screen is left out, and so are the delegated-manager personas: places are D10, and managers below Admins are D3.

**Why.** The roles plan moves access from code to data that Admins edit. These screens are the dashboard side of that plan. Every write goes through the API, which checks `access.view` and `access.edit`. The dashboard hides edit controls when `me/access` lacks `access.edit` everywhere, and it guards the route for Admins as a second line.

**Files.** `src/features/access-control/` (`api/`, `schemas/`, `hooks/`, `lib/`, `components/`, `testing/`), `src/app/(dashboard)/dashboard/management/access/`, `src/api/endpoints.ts` (`access`), `src/lib/auth/route-access.ts`, `src/lib/nav-config.ts`, `src/lib/management-items.ts`, `src/lib/management-sections.ts`, `.changeset/access-control-screens.md`.

**Tests.**

- `access.schema.test.ts`: every contract shape, plus the form rules.
- `access.api.test.ts`: routes, methods, query strings and strict parsing. A blank save reason is not sent.
- `access-hooks.test.tsx`: a write leaves the catalogue fresh. `useCanEdit` is true only for `access.edit` everywhere.
- The grant-draft, label, audit and role-filter tests.
- `role-permissions-tab.test.tsx`: the draft, the preview, the save, and the read-only cases.
- `grants-preview-dialog.test.tsx`.
- `access-dialogs.test.tsx`: assign needs a person, a group for `ig` roles and a future end time. A direct grant needs a reason.
- `access-views.test.tsx`: the check result, and the overview, delete and nav helpers.
- `route-access.test.ts`: seven access paths are Admins-only.

Ten hand mutants each fail a test.

**Guesses about the contract.** The dashboard accepts each of these, so a server that settles either way works unless noted:

- **Link state.** A person's link carries a `state` string, and the optional `inactive`, `revoked` and `expired` flags win over it.
- **Catalogue lists.** `scope_rules`, `scope_kinds` and `role_kinds` are string lists; `{name}` objects are also read.
- **Nullable fields.** `created_by`, `assigned_by`, `actor`, an entry's `role` and `user`, a role's `key` and `created_at` may be null. A null `actor` reads as "The server".
- **Direct-grant rules.** They come from the catalogue entry's `scopes` through the same map as roles (`ig` and `ig_campus` to `assigned`, `campus` to `own_campus`, and so on). Rust may allow fewer.
- **Rule select.** It always offers `allowed[permission]` from the role detail. The server is the only judge.
- **Scope in `me/access`.** It is `"everywhere"` or `{igs: [id]}`. Only `access.edit` with `"everywhere"` turns editing on.
- **Paging.** It uses `pageIndex`, `perPage` and `search` on `roles/{id}/people/` and `audit/`. `roles/` is not paged, and its search runs in the browser.
- **Query names.** The check takes `user`, `permission` and `ig`. The audit filters are `role`, `user` and `action`, and the action values are the write actions (`role.create` … `grant.delete`). `seed`, `sync` and `break_glass` entries are shown but have no filter chip.
- **Audit entry contents.** `before` and `after` are free JSON. A direct grant's permission is read from `after.permission`, else `before.permission`.
- **Write bodies.** Undo is `POST audit/{id}/undo/` with `{}`. `expires_at` is sent as a UTC ISO time. `me/access` is called without a trailing slash, as the contract writes it.

**What the Rust API needs to add for the mock.** None of these block the screens:

- A list of people who hold access roles. The mock's People list has none, so the page searches for a person and then shows them.
- Pending requests, "needs attention", blocked attempts and changes this week, for the overview.
- A person's campus in the person view.
- A request id on audit entries.
- The caller's own user id in `me/access`, so the dashboard can grey out changes to one's own access. Today the server's 403 says no.
- Server-side search on `roles/`.
- Places (D10).

**Not changed.** Nothing outside these screens reads the new grants yet. The other screens still use the role names in the token.

### Access 4. The editor shows the server's new refusals first

**What changed.** The roles editor now refuses some things it used to accept, and the screens say so before a click:

- **Roles that only mark accounts** (Student, an interest group's member role, Mulearner, Pre Member, Suspended) take no grants, whatever their kind. The role JSON carries `marks`, and the Permissions tab shows why in place of the grant list (`noGrantsReason`).
- **System roles** are given and taken back only by holders of `role.manage` as well as `access.edit`. The Give button, the People tab's take-back buttons and the assign dialog's role list follow `canHandOut`.
- **Sensitive permissions on scoped roles.** The server no longer lists them in a role's `allowed`, so their boxes are disabled with the existing "can't be given on a role of this kind" note.

**Why.** An independent review of the editor found ways around its rules (security ids ACC-1, ACC-2 and ACC-4 in mulearn-rs). The server refuses these writes either way. The screens now match it.

**Files.** `src/features/access-control/lib/role-rules.ts` (`canHandOut`, `noGrantsReason`), `schemas/access.schema.ts` (`marks`), `hooks/use-access-queries.ts` (`useHoldsEverywhere`), `components/role-detail.tsx`, `role-people-tab.tsx`, `role-permissions-tab.tsx`, `assign-role-dialog.tsx`, `testing/fixtures.ts`.

**Tests.** `role-rules.test.ts` (who may hand out which role; the reason for labels and marker roles), `role-permissions-tab.test.tsx` (a marker role shows its reason and no checkbox), `access-dialogs.test.tsx` (system roles are offered only with `role.manage`).

## Dashboard calls that Rust does not serve

**Method.** Every `/api/v1/...` path in `src` (not tests) was compared with every route the Rust server mounts. The Rust routes were read from the `.route(...)` calls in `mulearn-rs/crates/*/src`, with prefix constants, route closures, `path!` macros and loops resolved. Four routers build part of a path from a method call (`Kind::segment`, `Level::path`, `Show::slug`, `referral::PREFIX`), so those were filled in by hand from the source. A `${...}` in a dashboard path matches any one path segment. Query strings were ignored. The check compares paths only, not methods. Of 530 distinct dashboard paths, these are not mounted by Rust:

| Dashboard path | Called from | Status |
|---|---|---|
| `auth/get-access-token/` | `src/api/refresh.client.ts`, `src/api/refresh.server.ts` | Authserver route. Neither Django (`api/auth/urls.py` on `origin/dev`) nor Rust serves it. Rust serves `auth/refresh-token/`, which forwards to the authserver's `get-access-token/` (`mulearn-rs/docs/modules/identity/README.md`). |
| `auth/request-otp/` | `src/features/auth/api/auth.api.ts` | Authserver route; served by neither backend. |
| `auth/logout/` | `src/app/api/auth/logout/route.ts` | Authserver route; served by neither backend. The route ignores a failed call. |
| `auth/token-verification/` | `src/api/endpoints.ts` only (no caller) | Authserver route; served by neither backend. |
| `auth/signin-with-google/` | `src/features/auth/api/auth.api.ts` | Authserver route; served by neither backend. |
| `auth/google/login/callback/` | `src/features/auth/api/auth.api.ts` | Authserver route; served by neither backend. |
| `dashboard/ig/{id}/cover-image/` | `src/features/manage-ig/api/manage-ig.api.ts` | Django has it only on `staging` and `production`, not on `dev`. Rust, like Django `dev`, takes IG images as `cover_media_id` and `icon_media_id` in the IG write, after an upload through `POST media/uploads/` (`mulearn-rs/docs/modules/groups/README.md`, `mulearn-rs/docs/modules/platform/media.md`). Not changed on this branch. |
| `dashboard/ig/{id}/icon-image/` | `src/features/manage-ig/api/manage-ig.api.ts` | As above. |
| `dashboard/access/...` (14 paths) and `me/access` | `src/features/access-control/api/access.api.ts` | Added by Access 1, coded to `roles-editor-api.md`. They answer 404 until the Rust roles editor mounts them. |

The six `auth/` paths are the authserver's own routes (`authserver` `muauth` URLs). The dashboard sends them to `NEXT_PUBLIC_DJANGO_API_URL`, so in a deploy they must reach the authserver some other way, such as a proxy rule on the API host. This branch does not show how. Against a local Rust backend only password login works, because Rust forwards `auth/user-authentication/`. Token refresh, OTP login and Google login answer 404 unless something routes those paths to an authserver.

The retired routes are gone from the dashboard: Wadhwani and OpenGrad (D7), `register/validate/` (D7), `achievement/audit/` without a muid (D7), and the hackathon entry (D8). The scan found no Launchpad, public learning-circle, `/api/schema/`, `/api/docs/` or `/api/redoc/` calls.

Routes that Rust serves but nginx keeps on Django until a later step are listed in `mulearn-rs/docs/operations/cutover-and-rollback.md`. The scan does not cover them. D2's two Discord routes must move together: Django has no `connect-discord/start/`.
