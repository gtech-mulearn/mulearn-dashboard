/**
 * The Sentry SDK and its scrubbing, loaded only by `sentry.ts`'s dynamic import, and only in the
 * browser with `NEXT_PUBLIC_SENTRY_DSN` set (issue 0026). Nothing here is in a route's first load.
 */
import {
  type Breadcrumb,
  captureException,
  type ErrorEvent,
  init,
} from "@sentry/nextjs";
import { apiErrorTags } from "./api-error-tags";
import { type Scrubbable, scrubPII, truncateText } from "./scrub";
import { scrubUrl } from "./scrub-url";
import type { ErrorLogContext } from "./types";

type SentryOptions = Parameters<typeof init>[0];
type Integration = { name: string };

// Keys whose value is a credential. "code" and "auth" count only on their own or in the named
// forms, so status_code, zipcode and author are left alone.
const CREDENTIAL_KEY =
  "\\w{0,30}(?:token|passw|secret|csrf|api_?key|private_?key|credential|jwt)\\w{0,30}" +
  "|(?:\\w{0,30}_)?session(?:_?id|_?key|_?token)?|(?:\\w{0,30}_)?otp(?:_?code)?" +
  "|code|auth(?:_?code|_?token|orization)?|oauth[ _]?code";

/**
 * Free-text patterns and their replacements, applied in order. Every quantifier is bounded, and
 * the text is cut to MAX_TEXT_LENGTH first, so redaction stays fast on huge strings.
 */
const REDACTIONS: [RegExp, string][] = [
  [/\b(Bearer|Basic)\s+[\w.~+/=-]{1,2000}/gi, "$1 [REDACTED]"],
  [/\beyJ[\w-]{0,2000}\.[\w-]{1,2000}\.[\w-]{1,2000}/g, "[REDACTED_JWT]"],
  // key=value, key: value and "key":"value" pairs whose key names a credential.
  [
    new RegExp(
      `(["']?)\\b(${CREDENTIAL_KEY})\\1(\\s{0,5}[:=]\\s{0,5})(?:"[^"]{0,500}"|'[^']{0,500}'|[^\\s&#"',;}]{1,500})`,
      "gi",
    ),
    "$1$2$1$3[REDACTED]",
  ],
  [
    /[^\s@/:?#&="'<>%]{1,64}%40[^\s@/?#&="'<>]{1,255}\.[^\s@/?#&="'<>]{1,63}/g,
    "[REDACTED_EMAIL]",
  ],
  [
    /[^\s@/:?#"'<>]{1,64}@[^\s@/:?#"'<>]{1,255}\.[^\s@/:?#"'<>]{1,63}/g,
    "[REDACTED_EMAIL]",
  ],
  [/[^\s@/:?#&="'<>%]{1,64}(?:@|%40)mulearn\b/gi, "[REDACTED_MUID]"],
  [
    /\b[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}\b/gi,
    "[REDACTED_ID]",
  ],
  // Ten or more digits, optionally split by spaces or dashes: phone numbers and the like.
  [/\d(?:[\s-]?\d){9,40}/g, "[REDACTED_NUMBER]"],
];

/**
 * Free text (an error message, a breadcrumb), cut to MAX_TEXT_LENGTH, without credentials
 * (bearer tokens, JWTs, credential key/value pairs), emails (plain or URL-encoded), muids, uuids
 * or phone-length numbers.
 */
export function redactText(text: string): string {
  return REDACTIONS.reduce(
    (result, [pattern, replacement]) => result.replace(pattern, replacement),
    truncateText(text),
  );
}

// A script the browser loaded: keep its path, for source maps, and drop only query and fragment.
const SCRIPT_PATH = /(?:\/_next\/|\.m?js$)/;

/** A stack frame's filename or abs_path, without the page URL's query, fragment or ids. */
export function scrubFrameUrl(url: string): string {
  if (!/^(?:[a-z][\w+.-]*:\/\/|\/)/i.test(url)) return url;
  const withoutQuery = url.split(/[?#]/)[0];
  return SCRIPT_PATH.test(withoutQuery) ? withoutQuery : scrubUrl(url);
}

type StackFrames = NonNullable<
  NonNullable<
    NonNullable<
      NonNullable<ErrorEvent["exception"]>["values"]
    >[number]["stacktrace"]
  >["frames"]
>;

function scrubFrames(frames: StackFrames): StackFrames {
  return frames.map((frame) => ({
    ...frame,
    ...(frame.filename ? { filename: scrubFrameUrl(frame.filename) } : {}),
    ...(frame.abs_path ? { abs_path: scrubFrameUrl(frame.abs_path) } : {}),
  }));
}

/** Default integrations that send something other than an error, or record console output. */
const DROPPED_INTEGRATIONS = new Set([
  "BrowserTracing",
  "BrowserSession",
  "Console",
  "Replay",
  "ReplayCanvas",
  "Feedback",
  "BrowserProfiling",
  "WebVitals",
]);

const URL_BREADCRUMBS = new Set(["fetch", "xhr", "navigation"]);
const URL_KEYS = ["url", "from", "to"] as const;

function scrubRecord<T extends Scrubbable | undefined>(record: T): T {
  return record ? scrubPII(record) : record;
}

/** A breadcrumb that is safe to send, or null to drop it. */
export function scrubBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  if (breadcrumb.category === "console") return null;
  const scrubbed: Breadcrumb = { ...breadcrumb };
  if (scrubbed.message) scrubbed.message = redactText(scrubbed.message);
  if (scrubbed.data) {
    const data: Scrubbable = { ...scrubbed.data };
    if (URL_BREADCRUMBS.has(scrubbed.category ?? "")) {
      for (const key of URL_KEYS) {
        if (typeof data[key] === "string") data[key] = scrubUrl(data[key]);
      }
    }
    scrubbed.data = scrubPII(data);
  }
  return scrubbed;
}

/**
 * An event that is safe to send: no request body, cookies, headers or user; URLs (the page's,
 * breadcrumbs' and stack frames') without query strings or ids; personal keys redacted from extra, contexts and tags; emails and phone-length
 * numbers removed from messages.
 */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  const scrubbed: ErrorEvent = { ...event };
  scrubbed.request = event.request?.url
    ? { url: scrubUrl(event.request.url) }
    : undefined;
  if (!scrubbed.request) delete scrubbed.request;
  delete scrubbed.user;
  if (scrubbed.transaction)
    scrubbed.transaction = scrubUrl(scrubbed.transaction);
  if (scrubbed.message) scrubbed.message = redactText(scrubbed.message);
  scrubbed.extra = scrubRecord(event.extra);
  scrubbed.contexts = scrubRecord(event.contexts) as ErrorEvent["contexts"];
  scrubbed.tags = scrubRecord(event.tags) as ErrorEvent["tags"];
  if (event.exception?.values) {
    scrubbed.exception = {
      ...event.exception,
      values: event.exception.values.map((value) => ({
        ...value,
        value: value.value ? redactText(value.value) : value.value,
        ...(value.stacktrace?.frames
          ? {
              stacktrace: {
                ...value.stacktrace,
                frames: scrubFrames(value.stacktrace.frames),
              },
            }
          : {}),
      })),
    };
  }
  if (event.breadcrumbs) {
    scrubbed.breadcrumbs = event.breadcrumbs
      .map(scrubBreadcrumb)
      .filter((crumb): crumb is Breadcrumb => crumb !== null);
  }
  for (const key of ["extra", "contexts", "tags"] as const) {
    if (scrubbed[key] === undefined) delete scrubbed[key];
  }
  return scrubbed;
}

export function sentryOptions(dsn: string): SentryOptions {
  return {
    dsn,
    release: process.env.NEXT_PUBLIC_APP_VERSION
      ? `mulearn-dashboard@${process.env.NEXT_PUBLIC_APP_VERSION}`
      : undefined,
    // Collect nothing personal in the first place; beforeSend and beforeBreadcrumb scrub again.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    },
    sendClientReports: false,
    tracePropagationTargets: [],
    integrations: <T extends Integration>(defaults: T[]) =>
      defaults.filter((i) => !DROPPED_INTEGRATIONS.has(i.name)),
    beforeSend: (event: ErrorEvent) => scrubEvent(event),
    beforeBreadcrumb: (breadcrumb: Breadcrumb) => scrubBreadcrumb(breadcrumb),
  };
}

/** What the error-logging adapter needs from the SDK once it has started. */
export interface StartedSentry {
  report(error: Error, context?: ErrorLogContext): void;
}

/**
 * Sends one error, with its (already scrubbed) context and, for a failed API call, its endpoint,
 * status, code, kind and request id as tags (issue 0028). Never a request or response body.
 */
function report(error: Error, context?: ErrorLogContext): void {
  captureException(error, {
    contexts: context ? { details: context } : undefined,
    tags: apiErrorTags(error),
  });
}

/** Starts the SDK with the options above. */
export function startSentry(dsn: string): StartedSentry {
  init(sentryOptions(dsn));
  return { report };
}
