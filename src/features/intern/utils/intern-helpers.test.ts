import { describe, expect, it } from "vitest";
import { extractDjangoMessage } from "@/api/errors";
import {
  getHashtagError,
  getHashtagPrefix,
  normalizeHashtag,
} from "./intern-helpers";

describe("intern task hashtag", () => {
  it("builds the fixed prefix from the team code", () => {
    expect(getHashtagPrefix("FE")).toBe("#intern-fe-");
    expect(getHashtagPrefix()).toBe("#intern-");
  });

  it("accepts prefix + slug built the way the create dialog does", () => {
    const hashtag = normalizeHashtag(`${getHashtagPrefix("BE")}Login-Page`);
    expect(getHashtagError(hashtag, "BE")).toBeNull();
  });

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
