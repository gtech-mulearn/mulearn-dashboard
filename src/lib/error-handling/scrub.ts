/**
 * Personal-data scrubbing for error reports. Everything that leaves the browser in a report goes
 * through these: the error-logging service runs `scrubPII` on every context, and the Sentry
 * adapter runs them again on each event and breadcrumb (ADR-014). Free-text redaction lives with
 * the adapter in `sentry-client.ts`, so it loads only when reporting is on.
 */

export type Scrubbable = Record<string, unknown>;

const PII_KEYS = new Set([
  "email",
  "password",
  "phone",
  "address",
  "ssn",
  "token",
  "accessToken",
  "refreshToken",
  "authorization",
  "cookie",
  "secret",
  "creditCard",
  "cardNumber",
]);

const EMAIL_TEST = /\S+@\S+\.\S+/;

function isPlainObject(value: unknown): value is Scrubbable {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function scrubValue(value: unknown): unknown {
  if (typeof value === "string" && EMAIL_TEST.test(value)) {
    return "[REDACTED_EMAIL]";
  }
  if (Array.isArray(value)) return value.map(scrubValue);
  if (isPlainObject(value)) return scrubPII(value);
  return value;
}

/** Replaces personal keys with "[REDACTED]" and email-looking strings, at any depth. */
export function scrubPII<T extends Scrubbable>(context: T): T {
  const cleaned: Scrubbable = {};
  for (const [key, value] of Object.entries(context)) {
    cleaned[key] =
      PII_KEYS.has(key.toLowerCase()) || PII_KEYS.has(key)
        ? "[REDACTED]"
        : scrubValue(value);
  }
  return cleaned as T;
}
