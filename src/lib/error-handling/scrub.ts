/**
 * Personal-data scrubbing for error reports. Everything that leaves the browser in a report goes
 * through these: the error-logging service runs `scrubPII` on every context, and the Sentry
 * adapter runs them again on each event and breadcrumb (ADR-014). Free-text redaction lives with
 * the adapter in `sentry-client.ts`, so it loads only when reporting is on.
 */

export type Scrubbable = Record<string, unknown>;

// A key is personal when, lowercased with "_" and "-" removed, it contains one of these.
const PII_KEY_PARTS =
  /token|passw|secret|muid|phone|mobile|email|session|cookie|csrf|authorization|address|creditcard|cardnumber|apikey|privatekey|credential|jwt|dateofbirth/;
// Also personal, matched against the whole normalised key: an OTP, a date of birth or an SSN at
// either end (not inside, which would catch classNames and business_name), and a person's name.
// A bare "name" stays (browser, OS and error names), and so do filename, pathname and hostname.
const PII_KEY_WHOLE =
  /^(?:(?:otp|dob|ssn).*|.*(?:otp|dob|ssn)|(?:full|first|last|middle|given|family|sur|user|display)name)$/;

function isPersonalKey(key: string): boolean {
  const k = key.toLowerCase().replace(/[_-]/g, "");
  return PII_KEY_PARTS.test(k) || PII_KEY_WHOLE.test(k);
}

/** Longest string a report keeps; the rest is cut, so scrubbing stays fast on huge inputs. */
export const MAX_TEXT_LENGTH = 2_000;

export function truncateText(text: string): string {
  return text.length > MAX_TEXT_LENGTH
    ? `${text.slice(0, MAX_TEXT_LENGTH)}…[TRUNCATED]`
    : text;
}

// Bounded quantifiers keep these linear. The domain may not contain "/" or ":", so Firefox and
// Safari stack frames (`Page@https://…`) aren't taken for emails.
const EMAIL_TEST = /[^\s@]{1,64}@[^\s@/:]{1,255}\.[^\s@/:]/;
const MUID_TEST = /\S(?:@|%40)mulearn\b/i;

function isPlainObject(value: unknown): value is Scrubbable {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function scrubValue(value: unknown): unknown {
  if (typeof value === "string") {
    const text = truncateText(value);
    if (EMAIL_TEST.test(text)) return "[REDACTED_EMAIL]";
    if (MUID_TEST.test(text)) return "[REDACTED_MUID]";
    return text;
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
