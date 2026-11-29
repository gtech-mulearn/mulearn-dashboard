import { describe, expect, it } from "vitest";
import { ApiError, parseApiError } from "@/api/errors";
import { apiErrorTags } from "./api-error-tags";

const RID = "req_0193a1b2c3d4e5f60718293a4b5c6d7e";

describe("apiErrorTags", () => {
  it("tags an ApiError with its endpoint, status, code and request id", () => {
    const error = parseApiError(
      404,
      {
        hasError: true,
        statusCode: 404,
        code: "not_found",
        requestId: RID,
        message: { general: ["No such job for jane@example.org"] },
      },
      "/api/v1/dashboard/company/jobs/9b2f3c1e-1d2a-4f5b-8c7d-0e9f8a7b6c5d/apply/?ref=42",
    );

    expect(apiErrorTags(error)).toEqual({
      endpoint: "/api/v1/dashboard/company/jobs/:id/apply/",
      status: "404",
      code: "not_found",
      requestId: RID,
    });
  });

  it("replaces muids and numeric ids in the endpoint", () => {
    const error = new ApiError(500, "x", undefined, {
      endpoint: "/api/v1/dashboard/mentor/admin/assign/jane-doe@mulearn/12/",
    });

    expect(apiErrorTags(error)?.endpoint).toBe(
      "/api/v1/dashboard/mentor/admin/assign/:id/:id/",
    );
  });

  it("adds kind when the error carries one", () => {
    const error = Object.assign(new ApiError(504, "Timed out"), {
      kind: "timeout",
    });

    expect(apiErrorTags(error)).toEqual({ status: "504", kind: "timeout" });
  });

  it("leaves out what is missing or blank", () => {
    const error = new ApiError(400, "Bad", undefined, {
      code: " ",
      requestId: "",
    });

    expect(apiErrorTags(error)).toEqual({ status: "400" });
  });

  it("never includes the body, field errors or message", () => {
    const error = parseApiError(
      400,
      {
        hasError: true,
        code: "validation_error",
        message: { fields: { email: ["jane@example.org is taken"] } },
        response: { phone: "9876543210" },
      },
      "/api/v1/register/",
    );

    const text = JSON.stringify(apiErrorTags(error));
    for (const value of ["jane", "9876543210", "taken", "fields"]) {
      expect(text).not.toContain(value);
    }
  });

  it("gives nothing for errors that aren't API errors", () => {
    expect(apiErrorTags(new Error("boom"))).toBeUndefined();
    expect(
      apiErrorTags(Object.assign(new Error("x"), { status: "500" })),
    ).toBeUndefined();
  });

  it("caps tag values at Sentry's 200-character limit", () => {
    const error = new ApiError(500, "x", undefined, {
      code: "c".repeat(300),
    });

    expect(apiErrorTags(error)?.code).toHaveLength(200);
  });
});
