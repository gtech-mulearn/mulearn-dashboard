import type { Breadcrumb, ErrorEvent } from "@sentry/nextjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sentry = vi.hoisted(() => ({
  init: vi.fn(),
  captureException: vi.fn(),
}));
vi.mock("@sentry/nextjs", () => sentry);

const DSN = "https://public@o0.ingest.sentry.invalid/1";

/** A fresh copy of the modules, so the logger singleton sees the env stubbed by the test. */
async function load() {
  vi.resetModules();
  const service = await import("./error-logging.service");
  const adapter = await import("./sentry");
  const client = await import("./sentry-client");
  return { ...service, ...adapter, ...client };
}

beforeEach(() => {
  sentry.init.mockReset();
  sentry.captureException.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "group").mockImplementation(() => {});
  vi.spyOn(console, "table").mockImplementation(() => {});
  vi.spyOn(console, "groupEnd").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("with NEXT_PUBLIC_SENTRY_DSN unset", () => {
  it.each([
    undefined,
    "",
  ])("never loads or calls Sentry (DSN %j)", async (value) => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", value);
    const { errorLogger, initErrorReporting, isErrorReportingEnabled } =
      await load();

    expect(isErrorReportingEnabled()).toBe(false);
    await initErrorReporting();
    errorLogger.logError(new Error("boom"), { email: "a@b.co" });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(sentry.init).not.toHaveBeenCalled();
    expect(sentry.captureException).not.toHaveBeenCalled();
  });
});

describe("with NEXT_PUBLIC_SENTRY_DSN set", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
  });

  it("initialises once, reporting errors only, with no trace headers", async () => {
    const { initErrorReporting } = await load();

    await initErrorReporting();
    await initErrorReporting();

    expect(sentry.init).toHaveBeenCalledTimes(1);
    const options = sentry.init.mock.calls[0][0];
    expect(options.dsn).toBe(DSN);
    expect(options.dataCollection).toEqual({
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    });
    // An empty list means no backend call gets a sentry-trace or baggage header.
    expect(options.tracePropagationTargets).toEqual([]);
    expect(options.tracesSampleRate).toBeUndefined();
    expect(options.tracesSampler).toBeUndefined();
    expect(options.replaysSessionSampleRate).toBeUndefined();
    expect(options.replaysOnErrorSampleRate).toBeUndefined();

    const kept = options
      .integrations(
        [
          "BrowserTracing",
          "BrowserSession",
          "Console",
          "Replay",
          "GlobalHandlers",
          "Breadcrumbs",
          "LinkedErrors",
        ].map((name) => ({ name })),
      )
      .map((i: { name: string }) => i.name);
    expect(kept).toEqual(["GlobalHandlers", "Breadcrumbs", "LinkedErrors"]);
  });

  it("reports a logged error without personal fields", async () => {
    const { errorLogger } = await load();
    const error = new Error("boom");

    errorLogger.logError(error, {
      componentStack: "at Page",
      email: "a@b.co",
      profile: { phone: "9876543210", name: "x" },
    });

    await vi.waitFor(() =>
      expect(sentry.captureException).toHaveBeenCalledTimes(1),
    );
    const [reported, hint] = sentry.captureException.mock.calls[0];
    expect(reported).toBe(error);
    expect(hint.contexts.details).toEqual({
      componentStack: "at Page",
      email: "[REDACTED]",
      profile: { phone: "[REDACTED]", name: "x" },
    });
    expect(JSON.stringify(hint)).not.toContain("a@b.co");
    expect(JSON.stringify(hint)).not.toContain("9876543210");
  });

  it("tags a reported API error, and attaches no body", async () => {
    const { errorLogger } = await load();
    const { parseApiError } = await import("@/api/errors");
    const error = parseApiError(
      409,
      {
        hasError: true,
        code: "conflict",
        requestId: "req_abc123",
        message: { general: ["Already a member"] },
        response: { email: "jane@example.org", phone: "9876543210" },
      },
      "/api/v1/dashboard/lc/42/join/?invite=xyz",
    );

    errorLogger.logError(error, { digest: "d1" });

    await vi.waitFor(() =>
      expect(sentry.captureException).toHaveBeenCalledTimes(1),
    );
    const [reported, hint] = sentry.captureException.mock.calls[0];
    expect(reported).toBe(error);
    expect(hint.tags).toEqual({
      endpoint: "/api/v1/dashboard/lc/:id/join/",
      status: "409",
      code: "conflict",
      requestId: "req_abc123",
    });
    expect(hint.contexts).toEqual({ details: { digest: "d1" } });
    const text = JSON.stringify(hint);
    for (const value of ["jane", "9876543210", "xyz", "Already a member"]) {
      expect(text).not.toContain(value);
    }
  });

  it("adds no tags to errors that aren't API errors", async () => {
    const { errorLogger } = await load();

    errorLogger.logError(new Error("boom"));

    await vi.waitFor(() =>
      expect(sentry.captureException).toHaveBeenCalledTimes(1),
    );
    expect(sentry.captureException.mock.calls[0][1].tags).toBeUndefined();
  });

  it("stays inert on the server even with the DSN set", async () => {
    const { isErrorReportingEnabled } = await load();
    vi.stubGlobal("window", undefined);
    try {
      expect(isErrorReportingEnabled()).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("scrubEvent", () => {
  it("drops bodies, cookies, headers and the user, and strips URLs", async () => {
    const { scrubEvent } = await load();
    const event = {
      message: "failed for a@b.co",
      request: {
        url: "https://app.mulearn.org/profile/jane@mulearn?tab=karma",
        query_string: "tab=karma",
        data: { password: "p" },
        cookies: { sessionid: "s" },
        headers: { Authorization: "Bearer t", Referer: "https://x/?q=1" },
        env: { REMOTE_ADDR: "1.2.3.4" },
      },
      user: { email: "a@b.co", ip_address: "1.2.3.4" },
      extra: { token: "t", note: "a@b.co" },
      contexts: { details: { refreshToken: "r", ok: true } },
      tags: { email: "a@b.co", route: "/x" },
      exception: {
        values: [{ type: "Error", value: "User a@b.co exists" }],
      },
      breadcrumbs: [
        { category: "console", message: "a@b.co" },
        { category: "fetch", data: { url: "/api/v1/x/?email=a@b.co" } },
      ],
    } as unknown as ErrorEvent;

    const scrubbed = scrubEvent(event) as ErrorEvent;

    expect(scrubbed.request).toEqual({
      url: "https://app.mulearn.org/profile/:id",
    });
    expect(scrubbed.user).toBeUndefined();
    expect(scrubbed.extra).toEqual({
      token: "[REDACTED]",
      note: "[REDACTED_EMAIL]",
    });
    expect(scrubbed.contexts).toEqual({
      details: { refreshToken: "[REDACTED]", ok: true },
    });
    expect(scrubbed.tags).toEqual({ email: "[REDACTED]", route: "/x" });
    expect(scrubbed.message).toBe("failed for [REDACTED_EMAIL]");
    expect(scrubbed.exception?.values?.[0].value).toBe(
      "User [REDACTED_EMAIL] exists",
    );
    expect(scrubbed.breadcrumbs).toEqual([
      { category: "fetch", data: { url: "/api/v1/x/" } },
    ]);
    const text = JSON.stringify(scrubbed);
    for (const secret of [
      "a@b.co",
      "Bearer",
      "sessionid",
      "1.2.3.4",
      "karma",
    ]) {
      expect(text).not.toContain(secret);
    }
  });
});

describe("scrubBreadcrumb", () => {
  it("drops console breadcrumbs", async () => {
    const { scrubBreadcrumb } = await load();
    expect(scrubBreadcrumb({ category: "console", message: "hi" })).toBeNull();
  });

  it("strips query strings and ids from fetch, xhr and navigation breadcrumbs", async () => {
    const { scrubBreadcrumb } = await load();

    expect(
      scrubBreadcrumb({
        category: "fetch",
        data: {
          url: "https://api.invalid/api/v1/dashboard/user/reset-password/aB3xY9zQ/?email=a@b.co",
          method: "GET",
          status_code: 400,
        },
      }),
    ).toEqual({
      category: "fetch",
      data: {
        url: "https://api.invalid/api/v1/dashboard/user/reset-password/:id/",
        method: "GET",
        status_code: 400,
      },
    });
    expect(
      scrubBreadcrumb({
        category: "xhr",
        data: { url: "/api/v1/x/?q=1" },
      }),
    ).toEqual({ category: "xhr", data: { url: "/api/v1/x/" } });
    expect(
      scrubBreadcrumb({
        category: "navigation",
        data: { from: "/login?next=/a", to: "/profile/jane@mulearn?tab=1" },
      }),
    ).toEqual({
      category: "navigation",
      data: { from: "/login", to: "/profile/:id" },
    });
  });

  it("redacts personal data from other breadcrumbs' messages", async () => {
    const { scrubBreadcrumb } = await load();
    const crumb: Breadcrumb = {
      category: "ui.click",
      message: "button for a@b.co",
    };
    expect(scrubBreadcrumb(crumb)).toEqual({
      category: "ui.click",
      message: "button for [REDACTED_EMAIL]",
    });
  });
});

describe("redactText", () => {
  it("removes emails and phone-length digit runs from free text", async () => {
    const { redactText } = await load();
    expect(
      redactText("User a.b@c.org with phone +91 9876543210 already exists"),
    ).toBe(
      "User [REDACTED_EMAIL] with phone +[REDACTED_NUMBER] already exists",
    );
  });
});

// A made-up token ({"alg":"HS256"}.{"sub":"1"}."signature"), built at runtime so the
// source holds no token-shaped literal for secret scanners to flag.
const FAKE_JWT = [
  btoa('{"alg":"HS256"}'),
  btoa('{"sub":"1"}'),
  btoa("signature"),
]
  .map((part) => part.replace(/=+$/, ""))
  .join(".");

describe("redactText, credentials and ids", () => {
  it.each([
    ["muid awin@mulearn not found", "muid [REDACTED_MUID] not found"],
    ["user jane%40example.org exists", "user [REDACTED_EMAIL] exists"],
    [`header Bearer ${FAKE_JWT} sent`, "header Bearer [REDACTED] sent"],
    [`jwt ${FAKE_JWT} expired`, "jwt [REDACTED_JWT] expired"],
    [
      "GET /x?access_token=abc123&page=2 failed",
      "GET /x?access_token=[REDACTED]&page=2 failed",
    ],
    ["token=abc and otp=123456", "token=[REDACTED] and otp=[REDACTED]"],
    [
      "id 550e8400-e29b-41d4-a716-446655440000 missing",
      "id [REDACTED_ID] missing",
    ],
  ])("%s", async (input, expected) => {
    const { redactText } = await load();
    expect(redactText(input)).toBe(expected);
  });
});

describe("scrubEvent stack frames", () => {
  it("strips page URLs from frame filenames, keeping script paths usable", async () => {
    const { scrubEvent } = await load();
    const event = {
      exception: {
        values: [
          {
            type: "Error",
            value: "boom",
            stacktrace: {
              frames: [
                {
                  filename: "app:///reset-password?token=XYZ",
                  abs_path: "https://app.mulearn.org/reset-password?token=XYZ",
                  lineno: 1,
                },
                {
                  filename: "/profile/awin@mulearn",
                  abs_path: "https://app.mulearn.org/profile/awin@mulearn#k",
                },
                {
                  filename: "app:///_next/static/chunks/0ewe1zo1i8c7c.js",
                  abs_path:
                    "https://app.mulearn.org/_next/static/chunks/0ewe1zo1i8c7c.js?dpl=abc",
                  function: "render",
                },
                { filename: "<anonymous>", function: "x" },
              ],
            },
          },
        ],
      },
    } as unknown as ErrorEvent;

    const frames = scrubEvent(event).exception?.values?.[0].stacktrace?.frames;

    expect(frames).toEqual([
      {
        filename: "app:///reset-password",
        abs_path: "https://app.mulearn.org/reset-password",
        lineno: 1,
      },
      {
        filename: "/profile/:id",
        abs_path: "https://app.mulearn.org/profile/:id",
      },
      {
        filename: "app:///_next/static/chunks/0ewe1zo1i8c7c.js",
        abs_path:
          "https://app.mulearn.org/_next/static/chunks/0ewe1zo1i8c7c.js",
        function: "render",
      },
      { filename: "<anonymous>", function: "x" },
    ]);
    expect(JSON.stringify(frames)).not.toMatch(/XYZ|awin|dpl/);
  });
});

describe("redactText, credential pairs", () => {
  it.each([
    ["code=abc123 used", "code=[REDACTED] used"],
    ["auth_code=x", "auth_code=[REDACTED]"],
    ["otp_code=123456", "otp_code=[REDACTED]"],
    ["oauth code: q1w2", "oauth code: [REDACTED]"],
    ["auth=abc", "auth=[REDACTED]"],
    ["auth_token=abc", "auth_token=[REDACTED]"],
    ["token: abc", "token: [REDACTED]"],
    ["password: hunter2!", "password: [REDACTED]"],
    [
      "api_key=k1 and private_key: k2",
      "api_key=[REDACTED] and private_key: [REDACTED]",
    ],
    [
      '{"access_token":"opaque","page":2}',
      '{"access_token":[REDACTED],"page":2}',
    ],
    ["{'sessionid': 'abc def'}", "{'sessionid': [REDACTED]}"],
  ])("redacts %s", async (input, expected) => {
    const { redactText } = await load();
    expect(redactText(input)).toBe(expected);
  });

  it.each([
    "status_code=500",
    "error_code=E1",
    "zipcode=123",
    "author=Jane",
    "footprint=3",
    "authority: high",
    '{"status_code":500}',
  ])("keeps %s", async (input) => {
    const { redactText } = await load();
    expect(redactText(input)).toBe(input);
  });
});

describe("redactText on huge strings", () => {
  it.each([
    ["letters", "a".repeat(100_000)],
    ["at signs", "a@".repeat(50_000)],
    ["percent-40", "a%40".repeat(25_000)],
    ["word characters", "token_".repeat(16_000)],
  ])("finishes fast on 100k characters of %s", async (_label, input) => {
    const { redactText } = await load();
    const start = performance.now();
    const redacted = redactText(input);
    expect(performance.now() - start).toBeLessThan(50);
    expect(redacted.length).toBeLessThan(2_100);
    expect(redacted.endsWith("[TRUNCATED]")).toBe(true);
  });
});
