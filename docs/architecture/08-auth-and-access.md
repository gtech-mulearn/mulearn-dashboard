# Auth and access

How the dashboard signs users in, keeps their session, and decides which pages to show. Facts about today describe `dev` at 6d6cb30b. The decisions are [ADR-008](adr/ADR-008-token-storage.md), [ADR-009](adr/ADR-009-page-access.md) and [ADR-010](adr/ADR-010-single-flight-refresh.md); the backend's side is its auth page ([backend auth and permissions](https://github.com/gtech-mulearn/mulearnbackend/blob/dev/docs/architecture/08-auth-and-permissions.md)).

**The backend decides who can see and change data, on every request.** Everything on this page is about the browser's side: holding the session and showing the right pages. None of it is a security boundary.

## Signing in

- Sign-in, OTP, Google sign-in and token routes are under `/api/v1/auth/...` (`endpoints.auth` in `src/api/endpoints.ts`). The API host routes them to the authserver in every environment; the backend itself proxies some of them.
- Server-side changes to sign-in, refresh or logout are maintainer work in the authserver, which is a private repository. Dashboard issues cover only the dashboard's side.

## Tokens

**Today:**
- After sign-in, `src/lib/auth/token-store.ts` keeps the access token (15 minutes) and the refresh token (7 days) in cookies set from JavaScript, with `sameSite: "lax"` (deliberate: OAuth returns need it) and `secure` in production.
- Server-side code sets the access cookie with different options: `httpOnly` for 24 hours after a server-side refresh in `src/api/server.ts`, readable for 15 minutes in `src/app/api/auth/refresh/route.ts`.

**Target** ([ADR-008](adr/ADR-008-token-storage.md)):
- **One helper sets every token cookie,** with the same lifetime and flags on every path.
- **Keep untrusted script off the page.** Cookies set from JavaScript are readable by any script on the page, so content is never inserted as raw HTML, and markdown is sanitised. A Content-Security-Policy comes later as hardening.
- **Revisit storage when the backend starts phase 2 of its key separation** ([backend ADR-046](https://github.com/gtech-mulearn/mulearnbackend/blob/dev/docs/architecture/adr/ADR-046-tokens-keys-service-clients.md)). That phase brings rotating refresh tokens with reuse detection, revocation, and tokens verifiable with public keys.

## Refresh

**Today:**
- In the browser (`src/api/refresh.client.ts`), concurrent refreshes inside one tab share one promise, and across tabs a Web Locks lock lets one tab refresh at a time (issue 0023). The lock is held until the refresh settles, and each request is cut off after 15 s. A request that is cut off may still run on the server, so after the cutoff another request with the same refresh token can overlap it. That is harmless while get-access-token returns the refresh token it was sent; rotating refresh tokens (phase 2 of the key separation) must handle it.
- A refresh starts from the token the failed request was sent with, so a token another tab already stored is used without a call. A tab that waited behind another tab's refresh never sends the same refresh token again: it reports what that refresh ended with, including a 429's wait, which the tab holding the lock leaves in a short-lived cookie (`refreshFailure`) before it releases the lock.
- A refresh acts only on the session it started with: if the refresh token changed while it was out, its answer neither replaces nor ends the session in the cookies.
- Only the backend refusing the refresh token signs the user out: a 400, 401 or 403 with the failure envelope (`src/api/refresh-outcome.ts`, shared by the browser and the server). Anything else keeps the session (issue 0042):
  - In the browser, a network error, a timeout or a 5xx is tried once more after 2 s, inside the lock, and then the request fails with an `ApiError` of kind `unavailable`. A 429 isn't tried again: it fails at once with kind `rate_limited` and its `Retry-After`.
  - The dashboard shell's guard (`src/app/(dashboard)/onboarding-guard.tsx`) sends the tab to sign-in only when there is no session or the user info request ended with a 401. Any other failure shows a retry.
  - The refresh route (`src/app/api/auth/refresh/route.ts`, through `src/api/refresh.server.ts`) refreshes on the server when a page loads with an expired token. When the backend can't be reached it keeps the cookies and answers 503 with `Retry-After` and a link that tries again.
  - `getServerUser` returns null only for a 401 or 403. A refresh that couldn't be done, a 5xx or a network error throws, and the route group's `error.tsx` offers a retry.

**Target:** one refresh at a time, across tabs ([ADR-010](adr/ADR-010-single-flight-refresh.md)).

```mermaid
sequenceDiagram
  participant T1 as Tab 1
  participant T2 as Tab 2
  participant L as Lock (Web Locks)
  participant AS as Auth routes
  T1->>L: request "token-refresh"
  T2->>L: request "token-refresh" (waits)
  L-->>T1: granted
  T1->>AS: refresh with the refresh token
  AS-->>T1: new access token
  T1->>T1: store it, then post it on a BroadcastChannel
  T1-->>L: release
  L-->>T2: granted
  T2->>T2: token already fresh, skip the call
```

- **Inside a tab,** concurrent 401s wait on one refresh promise, as they do today.
- **Across tabs,** a Web Locks lock lets one tab refresh. The others read the stored result instead of calling again.
- **A 503 from the auth routes is temporary.** Retry once after a short wait, and never sign the user out for it, in the browser or on the server ([06-backend-contract.md](06-backend-contract.md), issue 0042).
- **The server-side refresh stays a second path.** It runs outside the browser and can't take the lock. It is revisited with the backend's key-separation phase 2.
- **A refused refresh signs the user out** in every tab.

## Page access

**Today:**
- `src/proxy.ts` runs before a page renders. It checks that the session cookie exists, decodes the role claims from the access token (without verifying it) and looks the route up in `src/lib/auth/route-access.ts`.
- Server pages check again: 43 call `requireRole` and 9 call `requireAuth` (`src/lib/auth/server.ts`). `requirePermission` exists, but no page uses it yet.
- Inside a page, `RoleGate` (`src/components/auth/role-gate.tsx`) and the `PERMISSIONS` map (`src/lib/auth/permissions.ts`) hide what a user can't use.
- Navigation is filtered by `src/hooks/use-filtered-nav.ts`, and in-page actions by `src/hooks/use-permissions.ts`.
- Role values are defined once, in `src/lib/auth/roles.ts`.

**The rules:**
1. **Users hold several roles at once.** A page opens if any role the user holds allows it. No check may assume a single role.
2. **Role lists are named.** Every layer takes its roles from a named group in `src/lib/auth/roles.ts` (such as `ADMIN_ROLES`) or a `PERMISSIONS` entry, never from role names written inline. A page's `requireRole` and its route-map entry use the same group.
3. **Page access is a convenience.** Hiding a page never replaces the backend's check, and no page may rely on being hidden.
4. **Per-interest-group roles** (`<code> CampusIGLead`) are matched through the helpers in `src/lib/auth/roles.ts`, never by string comparison in components.

**Target** ([ADR-009](adr/ADR-009-page-access.md)):
- Page access moves from token roles to the backend's grants, once the backend has an endpoint that returns the signed-in user's grants. No backend issue does that yet ([06-backend-contract.md](06-backend-contract.md)).
- That work is the Phase 5 epic in [github-issues/](github-issues/README.md).
- Until then, the layers stay, with tests for the multi-role union rule in each of them (issue 0021).

## Verifying tokens at the edge

`src/proxy.ts` decodes tokens because it has no key to verify them with. The backend's deferred key-separation phase 2 publishes public keys through the authserver. Then `src/proxy.ts` can verify tokens instead of decoding them, which is the "later, on demand" epic. It still won't make page access a security boundary.

## Calls without a session

8 files outside `src/api/` (not counting tests) use `publicApiClient` to call the backend without a token, the sign-out route (`src/app/api/auth/logout/route.ts`) uses `publicServerClient`, and `apiClient` sends no token when the visitor is signed out. The backend plans to require authentication by default and list public views explicitly (its Phase 5). The dashboard therefore keeps a list of every anonymous call it makes, with the reason each needs no session: [`scripts/allowlists/public-calls.txt`](../../scripts/allowlists/public-calls.txt) (issue 0033). A maintainer reviews it before it goes to the backend for that switch.

`bun scripts/check-public-calls.ts` runs in CI. It fails on a `publicApiClient` or `publicServerClient` call that isn't in the list, on a listed endpoint no longer called, on a call whose endpoint it can't work out, and on any other use of those clients (stored, passed on, exported again or destructured). A client is reached only by its name: importing `src/api/client.ts` or `src/api/server.ts` as a namespace and using it any other way, exporting either file again with `export *`, or importing it at run time (`import()`, `require`) fails the check too. A new way to send a request without the session must be known to the script, since its calls would otherwise go unchecked: `src/api/client.test.ts` and `server.test.ts` pin each file's exports, so a new export fails them until it is classified (one that sends no session goes in the script's list of clients; one that sends the session when there is one, like `authedFetch`, needs nothing), and the script reports one of the four known clients made by anything but a call to an unexported function declared in its file. The tests also check that `apiClient` and `serverApiClient` send the session. A path that isn't `/api/v<n>/` followed by written segments and single `{id}` placeholders fails too (`/api/v1/{x}`, a `{subPath}` or `{endpoint}`, `public{id}`, `..`), since its list line would then allow any endpoint. The script lists a call's path as its pattern (`/api/v1/x/{id}/`) and doesn't check what a caller passes for `{id}`. Instead every gateway refuses, before it sends, a path with a `.` or `..` segment, an empty segment, an encoded slash, a backslash or a `#`, or one that doesn't start with a single `/` (`src/api/request-path.ts`). So a value read from the page's address can't leave its path's written prefix, with or without a session. Every path object's function also encodes each value it is given with `seg()` (`src/api/paths.ts`, [#712](https://github.com/gtech-mulearn/mulearn-dashboard/issues/712)), so there a value holding `?` or `#` stays in its one segment, and one holding `/` or `\` is refused. A value written inline into a path in a feature's API file can still add segments, or end the path early with a `?`, until those are encoded too ([#714](https://github.com/gtech-mulearn/mulearn-dashboard/issues/714)). Next hands a page each route param encoded, so a page or component reads it with `routeParam()` (`src/lib/route-param.ts`), which decodes it once, and a path function then encodes it once; a source-scan test fails a file that reads a route param without it, or that decodes a value itself. `routeParam()` keeps a value that would hold `/`, `?`, `#` or `\` once decoded as Next handed it, so an inline path gets it encoded, and the gateways refuse it or it names no record. The proxy (`src/proxy.ts`) also answers 400 for any address whose path holds one of them encoded, as a second layer until #714. Ids and slugs never hold these; a muid can, since the backend builds it from the full name with only spaces removed, and such a person's profile and μJourney pages can't be opened by their address (the profile page couldn't before either) until #714 lets `?` and `#` through. The script follows a path object only when its literal is passed straight to `definePaths` (`src/api/paths.ts`), which freezes it and every object in it, so no code can change a path after the script has read it; wrap every path object in it. Each gateway sets the session and the method after the caller's options, and drops an `Authorization` header passed in them, so options passed through can't make a public call send a token, make a signed-in call drop its session, or change the method. `apiClient` calls made while signed out can't be found by reading the code, so they are added to the list by hand, with a reason starting "signed-out apiClient". So is a `fetch()` without a token, such as renewing the session from the refresh token, with a reason starting "raw fetch". The script doesn't check either kind.
