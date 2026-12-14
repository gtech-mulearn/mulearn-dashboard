/**
 * Smoke tests: sign in, the main pages render without an error state, sign out (issue 0034).
 * Selectors are roles and labels, never styling classes. The signed-in steps are skipped when
 * SMOKE_USER and SMOKE_PASSWORD aren't set.
 */
import { expect, type Page, type Request, test } from "@playwright/test";

const user = process.env.SMOKE_USER;
const password = process.env.SMOKE_PASSWORD;

// Shown by the app's error boundaries and failed queries. "(details)" is InlineErrorFallback's,
// which says only "Error" (details) for a crashed sidebar, topbar, banner or quick-action row.
const ERROR_STATE =
  /something went wrong|failed to load|unexpected error|\(details\)/i;
// The password input is named by its placeholder ("Enter your password") today: its "Password"
// label isn't associated with it. This matches either.
const PASSWORD = { name: /password/i } as const;

// A failed query is retried 3 times, 1, 2 and 4 s apart (src/app/providers.tsx), so its error
// state appears seconds after the first paint. A page has settled once none of its backend calls
// has been out for longer than the longest of those waits.
const SETTLED_AFTER_MS = 5_000;
const SETTLE_TIMEOUT_MS = 30_000;

/** Follows a page's backend calls: fetch and XHR requests to an /api/ path. */
function trackBackendCalls(page: Page) {
  const pending = new Set<Request>();
  let lastActivity = Date.now();
  const isBackendCall = (request: Request) =>
    ["fetch", "xhr"].includes(request.resourceType()) &&
    new URL(request.url()).pathname.startsWith("/api/");
  const ended = (request: Request) => {
    if (pending.delete(request)) lastActivity = Date.now();
  };
  page.on("request", (request) => {
    if (!isBackendCall(request)) return;
    pending.add(request);
    lastActivity = Date.now();
  });
  page.on("requestfinished", ended);
  page.on("requestfailed", ended);
  return {
    /** Start counting from now, as after a navigation whose calls may not have begun yet. */
    restart: () => {
      lastActivity = Date.now();
    },
    /** Milliseconds since the last backend call ended, or 0 while one is out. */
    quietFor: () => (pending.size > 0 ? 0 : Date.now() - lastActivity),
  };
}

test("the sign-in page renders", async ({ page }) => {
  await page.goto("/login");

  await expect(page.getByLabel("Email or MuID")).toBeVisible();
  await expect(page.getByRole("textbox", PASSWORD)).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});

test.describe("signed in", () => {
  // A page may wait up to SETTLE_TIMEOUT_MS for its calls to settle, on top of loading.
  test.describe.configure({ mode: "serial", timeout: 60_000 });
  test.skip(
    !user || !password,
    "Set SMOKE_USER and SMOKE_PASSWORD to run the signed-in steps.",
  );

  let page: Page;
  let backend: ReturnType<typeof trackBackendCalls>;

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage();
    backend = trackBackendCalls(page);
  });

  async function open(path: string) {
    const response = await page.goto(path);
    backend.restart();
    return response;
  }

  /**
   * Waits until the page's backend calls have settled, retries included, then checks the page is
   * still the one asked for and no error state is on screen. Checking at once would pass before a
   * failed query shows its error; not checking the address would pass a bounce to sign-in, which
   * answers 200 with a <main> and no error.
   */
  async function expectNoErrorState(path: string) {
    await expect
      .poll(() => backend.quietFor(), {
        message: `the page's backend calls settle (none out for ${SETTLED_AFTER_MS} ms)`,
        timeout: SETTLE_TIMEOUT_MS,
        intervals: [250],
      })
      .toBeGreaterThanOrEqual(SETTLED_AFTER_MS);
    expect(new URL(page.url()).pathname).toBe(path);
    await expect(page.getByText(ERROR_STATE)).toHaveCount(0);
  }

  test.afterAll(async () => {
    await page?.close();
  });

  test("signs in", async () => {
    await page.goto("/login");
    await page.getByLabel("Email or MuID").fill(user ?? "");
    await page.getByRole("textbox", PASSWORD).fill(password ?? "");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("the dashboard home renders", async () => {
    await open("/dashboard");

    await expect(
      page.getByRole("button", { name: "Account menu" }),
    ).toBeVisible();
    await expectNoErrorState("/dashboard");
  });

  for (const [name, path] of [
    ["events", "/dashboard/events"],
    ["learning circles", "/dashboard/learning-circle"],
    ["interest groups", "/dashboard/interest-groups"],
    ["the profile", "/dashboard/profile"],
  ] as const) {
    test(`${name} renders without an error state`, async () => {
      const response = await open(path);

      expect(response?.status()).toBeLessThan(400);
      await expect(page.getByRole("main")).toBeVisible();
      await expectNoErrorState(path);
    });
  }

  test("signs out", async () => {
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: "Logout" }).click();
    await page.getByRole("button", { name: "Logout" }).click();

    await expect(page).toHaveURL(/\/login/);
  });
});
