/**
 * Personal-data scrubbing for error reports. Everything that leaves the browser in a report goes
 * through these: the error-logging service runs `scrubPII` on every context, and the Sentry
 * adapter runs them again on each event and breadcrumb (ADR-014). Free-text redaction lives with
 * the adapter in `sentry-client.ts`, so it loads only when reporting is on.
 */

export type Scrubbable = Record<string, unknown>;

// A key is personal when, lowercased with "_" and "-" removed, it contains one of these.
const PII_KEY_PARTS =
  /token|passw|secret|muid|phone|mobile|email|session|cookie|csrf|authorization|address|ssn|creditcard|cardnumber/;
// Also personal: an OTP, and a person's name. A bare "name" stays (browser, OS and error names),
// and so do filename, pathname and hostname.
const PII_KEY_WHOLE =
  /^(?:otp.*|.*otp|(?:full|first|last|middle|given|family|sur|user|display)name)$/;

function isPersonalKey(key: string): boolean {
  const k = key.toLowerCase().replace(/[_-]/g, "");
  return PII_KEY_PARTS.test(k) || PII_KEY_WHOLE.test(k);
}

// The domain may not contain "/" or ":", so Firefox and Safari stack frames (`Page@https://…`)
// aren't taken for emails.
const EMAIL_TEST = /[^\s@]+@[^\s@/:]+\.[^\s@/:]+/;
const MUID_TEST = /\S@mulearn\b/i;

function isPlainObject(value: unknown): value is Scrubbable {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function scrubValue(value: unknown): unknown {
  if (typeof value === "string") {
    if (EMAIL_TEST.test(value)) return "[REDACTED_EMAIL]";
    if (MUID_TEST.test(value)) return "[REDACTED_MUID]";
  }
  if (Array.isArray(value)) return value.map(scrubValue);
  if (isPlainObject(value)) return scrubPII(value);
  return value;
}

/** Replaces personal keys with "[REDACTED]", and email- or muid-looking strings, at any depth. */
export function scrubPII<T extends Scrubbable>(context: T): T {
  const cleaned: Scrubbable = {};
  for (const [key, value] of Object.entries(context)) {
    cleaned[key] = isPersonalKey(key) ? "[REDACTED]" : scrubValue(value);
  }
  return cleaned as T;
}
