import { describe, expect, it } from "vitest";
import { ApiError } from "@/api/errors";
import { codeErrorMessage } from "./code-error-message";
import { maskEmail } from "./mask-email";

// The refusal envelope of mulearn-rs crates/email_verification/src/errors.rs.
const failure = (code: string, response: Record<string, unknown> = {}) =>
  new ApiError(400, "server message", {
    hasError: true,
    statusCode: 400,
    message: { general: ["server message"], error_code: code },
    response,
  });

describe("maskEmail", () => {
  // The cases of the backend's own doc test for `mask`.
  it("keeps the first letter and the domain, as the backend does", () => {
    expect(maskEmail("Asha@Example.com")).toBe("a•••@example.com");
    expect(maskEmail("ünal@x.org")).toBe("ü•••@x.org");
    expect(maskEmail("@x.org")).toBe("•••");
    expect(maskEmail("nobody")).toBe("•••");
  });
});

describe("codeErrorMessage", () => {
  it("counts the tries left", () => {
    expect(
      codeErrorMessage(failure("invalid_code", { attempts_left: 3 })),
    ).toBe("That code isn't right. 3 tries left.");
    expect(
      codeErrorMessage(failure("invalid_code", { attempts_left: 1 })),
    ).toBe("That code isn't right. 1 try left.");
    expect(
      codeErrorMessage(failure("invalid_code", { attempts_left: 0 })),
    ).toBe("Too many wrong tries. Request a new code.");
  });

  it("explains expiry and falls back to the server message", () => {
    expect(codeErrorMessage(failure("code_expired"))).toBe(
      "This code has expired. Request a new one.",
    );
    expect(codeErrorMessage(failure("mail_send_failed"))).toBe(
      "server message",
    );
  });

  it("falls back to its own sentence when the failure says nothing", () => {
    expect(codeErrorMessage(undefined)).toBe(
      "We couldn't check the code. Please try again.",
    );
  });
});
