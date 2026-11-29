/**
 * Sentry tags for a failed API call, so a report can be matched to backend logs (ADR-014,
 * issue 0028): the endpoint with ids replaced and no query, the HTTP status, and the backend's
 * `code`, `kind` and `requestId` when present. Never the body, field errors or message.
 *
 * `ApiError` is recognised by shape (an Error with a numeric `status`) rather than `instanceof`,
 * because `src/api/errors.ts` imports the error-logging service and importing it back would make
 * a cycle.
 */
import { scrubUrl } from "./scrub-url";

/** Sentry's limit on a tag value's length. */
const MAX_TAG_LENGTH = 200;

type ApiErrorShape = Error & {
  status: number;
  endpoint?: unknown;
  code?: unknown;
  kind?: unknown;
  requestId?: unknown;
};

function isApiErrorShape(error: Error): error is ApiErrorShape {
  return typeof (error as { status?: unknown }).status === "number";
}

function tagValue(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, MAX_TAG_LENGTH) : undefined;
}

export function apiErrorTags(error: Error): Record<string, string> | undefined {
  if (!isApiErrorShape(error)) return undefined;
  const endpoint = tagValue(error.endpoint);
  const tags: Record<string, string | undefined> = {
    endpoint: endpoint ? tagValue(scrubUrl(endpoint)) : undefined,
    status: String(error.status),
    code: tagValue(error.code),
    kind: tagValue(error.kind),
    requestId: tagValue(error.requestId),
  };
  return Object.fromEntries(
    Object.entries(tags).filter(
      (entry): entry is [string, string] => entry[1] !== undefined,
    ),
  );
}
