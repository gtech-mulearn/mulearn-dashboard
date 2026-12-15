import { toast } from "sonner";
import { ApiError } from "@/api";
import {
  extractDjangoMessage,
  MUTATION_TIMEOUT_MESSAGE,
  MUTATION_UNAVAILABLE_MESSAGE,
  TIMEOUT_MESSAGE,
  UNAVAILABLE_MESSAGE,
} from "@/api/errors";

export type ApiResponseErrorOptions = {
  fallback?: string;
};

/** The message for an error, and the backend's request id when it sent one (issue 0019). */
export type ApiResponseErrorDetails = {
  message: string;
  requestId?: string;
};

/** The backend's request id on an ApiError, for support to find the request in the logs. */
export const getRequestId = (error: unknown): string | undefined => {
  if (!(error instanceof ApiError)) return undefined;
  const requestId = error.requestId?.trim();
  return requestId ? requestId : undefined;
};

/** Copies text to the clipboard, saying whether it worked. */
export const copyText = async (
  text: string,
  what = "Copied",
): Promise<void> => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(what);
  } catch {
    toast.error("Couldn't copy to the clipboard");
  }
};

const FIELD_NAME_PATTERN = /_/g;

const formatFieldName = (field: string): string =>
  field.replace(FIELD_NAME_PATTERN, " ");

const collectValidationMessages = (
  value: unknown,
  field?: string,
): string[] => {
  if (!value) return [];

  if (typeof value === "string") {
    return field ? [`${formatFieldName(field)}: ${value}`] : [value];
  }

  if (Array.isArray(value)) {
    return value.flatMap((item) => collectValidationMessages(item, field));
  }

  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).flatMap(
      ([key, nestedValue]) =>
        collectValidationMessages(nestedValue, key === "general" ? field : key),
    );
  }

  return [];
};

const extractNestedValidationMessage = (data: unknown): string | null => {
  if (!data || typeof data !== "object") return null;

  const message = (data as Record<string, unknown>).message;
  const messages = collectValidationMessages(message);

  return messages.length > 0 ? messages.join(" | ") : null;
};

/**
 * A readable message for an error. Pass `withRequestId: true` to get the backend's request id too,
 * as `{ message, requestId }`; without it, the message alone, as before.
 */
export function getApiResponseError(
  error: unknown,
  options: ApiResponseErrorOptions & { withRequestId: true },
): ApiResponseErrorDetails;
export function getApiResponseError(
  error: unknown,
  options?: ApiResponseErrorOptions & { withRequestId?: false },
): string;
export function getApiResponseError(
  error: unknown,
  options: ApiResponseErrorOptions & { withRequestId?: boolean } = {},
): string | ApiResponseErrorDetails {
  const message = messageFor(error, options);
  return options.withRequestId
    ? { message, requestId: getRequestId(error) }
    : message;
}

/**
 * Shows an error toast: the message and, when the backend sent one, the request id with a button
 * to copy it. Without a request id it looks exactly like `toast.error(message)`. Pass `message` to
 * show your own text instead of the error's.
 */
export const toastApiError = (
  error: unknown,
  options: ApiResponseErrorOptions & { message?: string } = {},
): void => {
  const message = options.message ?? messageFor(error, options);
  const requestId = getRequestId(error);
  if (!requestId) {
    toast.error(message);
    return;
  }
  toast.error(message, {
    description: `Request id: ${requestId}`,
    action: {
      label: "Copy id",
      onClick: (event) => {
        // Sonner closes the toast after an action unless told not to. Keep it open, so the id is
        // still on screen if copying fails (no clipboard over plain http, or permission denied).
        event.preventDefault();
        void copyText(requestId, "Request id copied");
      },
    },
  });
};

const messageFor = (
  error: unknown,
  options: ApiResponseErrorOptions,
): string => {
  const { fallback = "An unexpected error occurred" } = options;

  if (error instanceof ApiError) {
    // 0. A call cut off by the client or a gateway (issue 0022): the body, if any, is the gateway's.
    //    A mutation's timeout says it may still go through (the API client sets that message).
    if (error.kind === "timeout") {
      return error.message === MUTATION_TIMEOUT_MESSAGE
        ? MUTATION_TIMEOUT_MESSAGE
        : TIMEOUT_MESSAGE;
    }
    // A gateway's 502 likewise: the server is unavailable, and a mutation may still have gone through.
    if (error.kind === "unavailable" && error.status === 502) {
      return error.message === MUTATION_UNAVAILABLE_MESSAGE
        ? MUTATION_UNAVAILABLE_MESSAGE
        : UNAVAILABLE_MESSAGE;
    }

    // 1. Django-style message extraction
    const djangoMessage = extractDjangoMessage(error.data);
    if (djangoMessage) return djangoMessage;

    // 2. Nested Django/DRF validation payloads
    const nestedValidationMessage = extractNestedValidationMessage(error.data);
    if (nestedValidationMessage) return nestedValidationMessage;

    // 3. ApiError.message
    if (error.message) return error.message;
  }

  // 4. Plain string
  if (typeof error === "string") return error;

  // 5. Generic Error / object with message
  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof (error as Record<string, unknown>).message === "string"
  ) {
    return (error as Record<string, unknown>).message as string;
  }

  return fallback;
};
