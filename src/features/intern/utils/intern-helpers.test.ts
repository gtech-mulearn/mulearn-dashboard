import { describe, expect, it } from "vitest";
import { extractDjangoMessage } from "@/api/errors";
import { getHashtagError, normalizeHashtag } from "./intern-helpers";

describe("intern task hashtag", () => {
  it("normalizes like the backend", () => {
    expect(normalizeHashtag(" #INTERN-FE-Login-Page ")).toBe(
      "#intern-fe-login-page",
    );
  });

  it("accepts the team prefix followed by a slug", () => {
    expect(getHashtagError("#intern-fe-login-page", "FE")).toBeNull();
  });

  it.each([
    "",
    "#intern-be-login",
    "#intern-fe-",
    "#intern-fe-a--b",
    "#intern-fe-a_b",
    `#intern-fe-${"a".repeat(65)}`,
  ])("rejects %j", (hashtag) => {
    expect(getHashtagError(hashtag, "FE")).not.toBeNull();
  });

  it("surfaces field errors the backend puts in `response`", () => {
    expect(
      extractDjangoMessage({
        hasError: true,
        message: { general: [] },
        response: { hashtag: ["This field is required."] },
      }),
    ).toBe("hashtag: This field is required.");
  });
});
