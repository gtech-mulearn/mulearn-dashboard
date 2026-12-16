import { ApiError, UNSAFE_PATH_MESSAGE } from "./errors";

/**
 * Throws an ApiError (400, `kind: "unsafe_path"`) for a path requestPathProblem refuses. Each gateway
 * calls it before it sends anything.
 */
export function assertRequestPath(endpoint: string): void {
  if (requestPathProblem(endpoint) === null) return;
  throw new ApiError(400, UNSAFE_PATH_MESSAGE, undefined, {
    kind: "unsafe_path",
    endpoint: endpoint.split(/[?#]/, 1)[0],
  });
}

/**
 * Why the gateways refuse to send a request to `endpoint`, or null when they may.
 *
 * A path object's function puts the value it is given in its path (`/api/v1/x/${id}/`). A value read
 * from the page's address or a form could hold `../` or an encoded slash, and the request would then
 * climb out of the path its template writes, with the user's session for apiClient. So every
 * gateway (apiClient, publicApiClient, authedFetch, serverApiClient, publicServerClient) checks the
 * path before it sends:
 *   - it starts with one "/" (not "//", which would name another host);
 *   - it has no "#": fetch never sends what follows one, so the rest of the template would be lost;
 *   - up to the query string, no segment is empty before the last, is "." or "..", or holds "/" or
 *     "\" once decoded (`%2e%2e`, `%2F`), and there is no backslash and no control character.
 * So a value can't leave its path's written prefix. The gateways can't tell a template's own "?" or
 * "/" from one inside a value, so the values themselves are encoded where they go in: every path
 * object's function puts them through seg() (src/api/paths.ts, dashboard #712). A path written
 * inline in a feature's API file doesn't yet (dashboard #714), so there a value holding "/" or "?"
 * can still add segments or end the path early.
 */
export function requestPathProblem(endpoint: string): string | null {
  if (!endpoint.startsWith("/") || endpoint.startsWith("//")) {
    return "it doesn't start with a single /";
  }
  if (endpoint.includes("#")) return "it has a #";
  const path = endpoint.split("?", 1)[0];
  // biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what it refuses.
  if (/[\\\u0000-\u001f\u007f]/.test(path)) {
    return "it has a backslash or a control character";
  }
  const segments = path.slice(1).split("/");
  for (const [i, segment] of segments.entries()) {
    if (segment === "" && i < segments.length - 1) {
      return "it has an empty segment";
    }
    const decoded = decodeSegment(segment);
    if (decoded === "." || decoded === "..") {
      return "it has a . or .. segment";
    }
    if (/[/\\]/.test(decoded)) return "it has an encoded slash";
  }
  return null;
}

/**
 * A segment as a server reads it: each %XX decoded once, byte by byte, and anything else as written
 * (`a%2Fb%zz` is "a/b%zz"). Only ".", "/" and "\" matter here, and each is one byte.
 */
function decodeSegment(segment: string): string {
  return segment.replace(/%([0-9a-f]{2})/gi, (_, hex: string) =>
    String.fromCharCode(Number.parseInt(hex, 16)),
  );
}
