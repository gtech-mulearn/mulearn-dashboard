/**
 * URLs and endpoints that are safe to put in an error report (issues 0026 and 0028). Kept apart
 * from `scrub.ts` so code that only scrubs contexts doesn't carry it.
 */

// Path segments made of letters, dashes and underscores are route words; `v1` is a version.
// Anything else (a number, a uuid, a token, a muid with "@") is an id and becomes ":id".
const ROUTE_WORD = /^(?:[A-Za-z][A-Za-z_-]*|v\d+)$/;
const ORIGIN = /^([a-z][a-z\d+.-]*:\/\/[^/?#]*)(.*)$/i;
// The gateways append " (server)" to server-side endpoints.
const KNOWN_SUFFIX = /^ \([a-z]+\)$/;

/**
 * A URL or path that is safe to report: no query string or fragment, and every id-like path
 * segment replaced with ":id". The origin of an absolute URL is kept.
 */
export function scrubUrl(url: string): string {
  const [, location = "", suffix = ""] = /^(\S*)([\s\S]*)$/.exec(url) ?? [];
  const withoutQuery = location.split(/[?#]/)[0];
  const [, origin = "", path = withoutQuery] = ORIGIN.exec(withoutQuery) ?? [];
  const safePath = path
    .split("/")
    .map((segment) =>
      segment === "" || ROUTE_WORD.test(segment) ? segment : ":id",
    )
    .join("/");
  return `${origin}${safePath}${KNOWN_SUFFIX.test(suffix) ? suffix : ""}`;
}
