import { describe, expect, it } from "vitest";
import { extractDjangoMessage } from "./errors";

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
