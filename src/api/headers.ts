/**
 * The headers a gateway sends: its own, then the caller's, then the session's token.
 *
 * The caller's headers may be a record, a list of pairs or a Headers object, and replace one of the
 * gateway's own whatever the case of the name. An Authorization header among them is dropped: only
 * the gateway decides whether a call carries the session, so options can't make a public call send
 * a token, or an authenticated one go without (issue 0033).
 */
export function gatewayHeaders(
  own: Readonly<Record<string, string>>,
  caller: HeadersInit | undefined,
  token: string | undefined,
): Record<string, string> {
  const headers: Record<string, string> = { ...own };
  new Headers(caller).forEach((value, name) => {
    if (name === "authorization") return;
    for (const key of Object.keys(headers)) {
      if (key.toLowerCase() === name) delete headers[key];
    }
    headers[name] = value;
  });
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}
