# Rust migration ledger

One row per commit on the `rust-migration` branch. A commit's row is added in the commit after it, because a commit cannot hold its own hash.

Baseline on `rust-migration` before any change (`1e5273c7`): typecheck passes; vitest has 14 failing tests, all in `src/features/company-jobs/schemas/jobs.form.test.ts`, and `src/features/mujourney/utils/markdown.test.ts` reports "No test suite found".

| Date | Commit | Item | Summary | Checks |
|---|---|---|---|---|
| 2026-12-27 | `54aa7dfd` | D1 | Email verification at signup, in Account settings and as a profile nudge; Edit Profile email read-only; profile save drops `email` | vitest on the D1 files: 20 files, 81 tests pass; typecheck passes; biome clean on the 40 changed files; forbidden-pattern scan clean |
| 2026-12-27 | `df528c88` | D2 | Discord connect fetches the authorize URL from `connect-discord/start/` (https on discord.com only) and sends `code` and `state` back encoded; `NEXT_PUBLIC_DISCORD_AUTH_URL` removed | vitest on the connect API, the Discord page, `proxy.test.ts` and `return-path.test.ts`: 4 files, 41 tests pass; typecheck passes; biome clean on the 9 changed source files; forbidden-pattern scan clean |
| 2026-12-27 | `37c35a34` | D3 | Zonal and district schemas drop `user_id` and `lead_number`, accept null karma, rank, level and lead; rows keyed by `muid`; Lead Number columns removed; district Rank and Campus Lead columns not sortable | vitest on `src/features/zonal` and `src/features/district`: 4 files, 12 tests pass; typecheck passes; biome clean on the 8 changed files; forbidden-pattern scan clean |
| 2026-12-27 | `07610e07` | D4 | `ADMIN` removed from `zonal:view`, `district:view`, `ZONAL_ROLES` and `DISTRICT_ROLES` | vitest on `src/lib`: 11 files, 178 tests pass; typecheck passes; biome clean on the 4 changed files; forbidden-pattern scan clean |
| 2026-12-27 | `5d85aad8` | D5 | `images.remotePatterns` gets the API origin under `/muback-media/**` and the optional `NEXT_PUBLIC_MEDIA_URL` under `/v1/media/**`; `NEXT_PUBLIC_ALLOW_LOCAL_API` adds http and `dangerouslyAllowLocalIP` | `config/api-hosts.test.ts`: 6 tests pass; typecheck passes; biome clean on the 3 changed source files; config loads through Next's loader with the flag on and off; forbidden-pattern scan clean |
| 2026-12-27 | `2efbb665` | D6 | CSP built by `contentSecurityPolicy`: with the local flag and an http API, the origin joins `connect-src` and `img-src` and `upgrade-insecure-requests` is dropped; otherwise unchanged | `config/api-hosts.test.ts`: 11 tests pass (production CSP pinned as a literal); typecheck passes; biome clean on the 3 changed source files; headers from `next.config.ts` diffed before and after (identical with the flag off); forbidden-pattern scan clean |
