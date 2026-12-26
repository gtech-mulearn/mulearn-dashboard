import { describe, expect, it } from "vitest";
import {
  ApiError,
  extractDjangoMessage,
  getApiErrorCode,
  getApiErrorNumber,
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
