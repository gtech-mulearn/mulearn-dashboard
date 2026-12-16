/**
 * The characters a route param may not hold once decoded (see routeParam). The proxy
 * (src/proxy.ts) refuses an address that holds one encoded.
 */
export const PATH_SEPARATORS = ["/", "?", "#", "\\"] as const;

/**
 * A route param as the value it names: `john@mulearn`, not `john%40mulearn`.
 *
 * 📍 src/lib/route-param.ts
 *
 * Next.js hands a page each dynamic param encoded with `encodeURIComponent`, through `params` and
 * `useParams()` alike (`getParamValue` in next/dist/shared/lib/router/utils/get-dynamic-param.js).
 * A path object's function encodes each value it is given with `seg()` (src/api/paths.ts), so a
 * param passed on as Next hands it over is encoded twice and names another record. Read every
 * route param through this, once, where the page or component takes it.
 *
 * A value that holds `/`, `?`, `#` or `\` once decoded is returned as Next handed it, still encoded.
 * Decoded, it could add segments to a path written inline in a feature's API file (dashboard #714)
 * or end it early; encoded, the gateways refuse it or it names no record. The proxy (src/proxy.ts)
 * answers 400 for such an address first, as a second layer. A muid can hold one (the backend builds
 * it from the full name, keeping everything but spaces), so such a person's pages can't be opened
 * by their address; with a `/` or `\`, they never could. Once #714 encodes the inline paths, `?`
 * and `#` can be taken out of PATH_SEPARATORS, which lets them through here and in the proxy.
 *
 * A catch-all param's array gives its first value, as the callers read it before. A value that
 * isn't valid percent-encoding is returned as it is.
 */
export function routeParam(value: string): string;
export function routeParam(
  value: string | string[] | undefined,
): string | undefined;
export function routeParam(
  value: string | string[] | undefined,
): string | undefined {
  const first = Array.isArray(value) ? value[0] : value;
  if (first === undefined) return undefined;
  let decoded: string;
  try {
    decoded = decodeURIComponent(first);
  } catch {
    return first;
  }
  return PATH_SEPARATORS.some((char) => decoded.includes(char))
    ? first
    : decoded;
}
