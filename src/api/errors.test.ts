import { describe, expect, it } from "vitest";
import {
  ApiError,
  extractDjangoMessage,
  getApiErrorCode,
  getApiErrorNumber,
  getApiStatus,
} from "./errors";

describe("extractDjangoMessage", () => {
  it("falls back to response field errors when message is empty", () => {
    expect(
      extractDjangoMessage({
        hasError: true,
        message: "",
        response: { code: ["Team code already exists."] },
      }),
    ).toBe("code: Team code already exists.");
  });

  it("falls back to response field errors when general is empty", () => {
    expect(
      extractDjangoMessage({
        hasError: true,
        message: { general: [] },
        response: { deadline: ["Deadline cannot be changed."] },
      }),
    ).toBe("deadline: Deadline cannot be changed.");
  });
});

const apiError = (data: unknown) => new ApiError(400, "x", data);

describe("getApiErrorCode", () => {
  it("reads message.error_code from the envelope", () => {
    const error = apiError({
      hasError: true,
      statusCode: 409,
      message: { general: ["taken"], error_code: "email_taken" },
      response: {},
    });
    expect(getApiErrorCode(error)).toBe("email_taken");
  });

  it("is null for other errors and for envelopes without a code", () => {
    expect(getApiErrorCode(new Error("x"))).toBeNull();
    expect(
      getApiErrorCode(apiError({ message: { general: ["x"] } })),
    ).toBeNull();
    expect(
      getApiErrorCode(apiError({ message: { error_code: 7 } })),
    ).toBeNull();
    expect(getApiErrorCode(apiError(undefined))).toBeNull();
  });
});

describe("getApiErrorNumber", () => {
  it("reads numeric hints from the failure's response", () => {
    const error = apiError({ message: {}, response: { retry_after: 42 } });
    expect(getApiErrorNumber(error, "retry_after")).toBe(42);
    expect(getApiErrorNumber(error, "attempts_left")).toBeNull();
  });

  it("ignores values that are not finite numbers, and other errors", () => {
    const error = apiError({
      response: { retry_after: "42", attempts_left: Number.NaN },
    });
    expect(getApiErrorNumber(error, "retry_after")).toBeNull();
    expect(getApiErrorNumber(error, "attempts_left")).toBeNull();
    expect(getApiErrorNumber(new Error("x"), "retry_after")).toBeNull();
  });
});

describe("getApiStatus", () => {
  it("prefers the envelope's statusCode over the HTTP status", () => {
    expect(getApiStatus(apiError({ hasError: true, statusCode: 404 }))).toBe(
      404,
    );
    expect(getApiStatus(apiError({ statusCode: 403 }))).toBe(403);
  });

  it("falls back to the HTTP status without a usable statusCode", () => {
    expect(getApiStatus(new ApiError(404, "x", {}))).toBe(404);
    expect(getApiStatus(new ApiError(500, "x", undefined))).toBe(500);
    expect(getApiStatus(apiError({ statusCode: "404" }))).toBe(400);
    expect(getApiStatus(apiError({ statusCode: 4.5 }))).toBe(400);
  });

  it("is null for errors that are not ApiErrors", () => {
    expect(getApiStatus(new Error("x"))).toBeNull();
    expect(getApiStatus(undefined)).toBeNull();
  });
});
