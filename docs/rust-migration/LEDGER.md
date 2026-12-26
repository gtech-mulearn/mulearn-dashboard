# Rust migration ledger

One row per commit on the `rust-migration` branch. A commit's row is added in the commit after it, because a commit cannot hold its own hash.

Baseline on `rust-migration` before any change (`1e5273c7`): typecheck passes; vitest has 14 failing tests, all in `src/features/company-jobs/schemas/jobs.form.test.ts`, and `src/features/mujourney/utils/markdown.test.ts` reports "No test suite found".

| Date | Commit | Item | Summary | Checks |
|---|---|---|---|---|
