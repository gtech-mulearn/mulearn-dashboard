/** Appends the params that have a value. */
export function withQuery(endpoint: string, params: object): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  return `${endpoint}?${query}`;
}
