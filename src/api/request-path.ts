import { ApiError, DEFAULT_ERROR_MESSAGE } from "./errors";

/**
 * Throws an ApiError (400, `kind: "unsafe_path"`) for a path requestPathProblem refuses. Each gateway
 * calls it before it sends anything.
 */
export function assertRequestPath(endpoint: string): void {
  if (requestPathProblem(endpoint) === null) return;
  throw new ApiError(400, DEFAULT_ERROR_MESSAGE, undefined, {
    kind: "unsafe_path",
    endpoint: endpoint.split(/[?#]/, 1)[0],
  });
}

/**
 * Why the gateways refuse to send a request to `endpoint`, or null when they may.
 *
 * A path object's function puts the value it is given in its path (`/api/v1/x/${id}/`). A value read
 * from the page's address or a form could hold `../` or an encoded slash, and the request would then
 * reach another endpoint than the one its path names, with the user's session for apiClient. So
 * every gateway (apiClient, publicApiClient, authedFetch, serverApiClient, publicServerClient) checks
 * the path before it sends, up to the query string:
 *   - it starts with one "/" (not "//", which would name another host);
 *   - no segment is empty before the last, is "." or "..", or holds "/" or "\" once decoded
 *     (`%2e%2e`, `%2F`);
 *   - it has no backslash and no control character.
 * A value with a plain "/" in it still adds segments, under the path's own prefix.
 * scripts/check-public-calls.ts lists each call's path as its pattern (`/api/v1/x/{id}/`) and relies
 * on this for what a value can't do (issue 0033).
 */
export function requestPathProblem(endpoint: string): string | null {
  if (!endpoint.startsWith("/") || endpoint.startsWith("//")) {
    return "it doesn't start with a single /";
  }
  const path = endpoint.split(/[?#]/, 1)[0];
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
