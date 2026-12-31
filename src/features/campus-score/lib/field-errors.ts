import { ApiError } from "@/api/errors";
import { detailsToForm } from "./submission-form";

export interface FieldError {
  /** react-hook-form path, e.g. "details.start_date" or "members.1.user_type". */
  path: string;
  message: string;
}

const DETAIL_KEYS = new Set(Object.keys(detailsToForm({})));

/** An error value is a string or a list of strings, depending on the endpoint. */
function toText(value: unknown): string | null {
  if (typeof value === "string") return value || null;
  if (!Array.isArray(value)) return null;
  const texts = value.filter((v): v is string => typeof v === "string");
  return texts.length > 0 ? texts.join(" ") : null;
}

/** Walks nested field maps; list items that are maps are rows by index. */
function collect(value: unknown, path: string): FieldError[] {
  const message = toText(value);
  if (message) return [{ path, message }];
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, nested]) =>
    collect(nested, path ? `${path}.${key}` : key),
  );
}

/** Every field problem in a failed create, edit or submit. */
export function getFieldErrors(error: unknown): FieldError[] {
  if (!(error instanceof ApiError)) return [];
  const message = (error.data as { message?: unknown } | null)?.message;
  if (!message || typeof message !== "object") return [];
  const {
    general: _general,
    error_code: _code,
    ...fields
  } = message as Record<string, unknown>;
  return collect(fields, "").map((field) =>
    // A 409 on a taken event or CVP task names the detail key at the top level.
    DETAIL_KEYS.has(field.path)
      ? { ...field, path: `details.${field.path}` }
      : field,
  );
}
