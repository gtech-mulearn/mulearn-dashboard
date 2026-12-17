import { describe, expect, it } from "vitest";
import { MentorApplicationResponseSchema, OnboardingFormSchema } from ".";

const wrap = (response: unknown) => ({
  hasError: false,
  statusCode: 200,
  message: { general: [] },
  response,
});

describe("MentorApplicationResponseSchema", () => {
  it("reads an approved mentor whose preferred_ig_ids is null", () => {
    const parsed = MentorApplicationResponseSchema.parse(
      wrap({
        id: "profile",
        applications: [
          {
            id: "app",
            status: "APPROVED",
            mentor_tier: "COMPANY_MENTOR",
            org: "Acme",
            preferred_ig_ids: null,
          },
        ],
        preferred_igs: [],
      }),
    );
    expect(parsed.response).toMatchObject({
      id: "app",
      status: "APPROVED",
      mentor_tier: "COMPANY_MENTOR",
      preferred_ig_ids: [],
    });
  });

  it("defaults a missing preferred_ig_ids to an empty list", () => {
    expect(
      MentorApplicationResponseSchema.parse(wrap({ id: "app" })).response
        .preferred_ig_ids,
    ).toEqual([]);
  });
});

describe("OnboardingFormSchema", () => {
  const values = {
    about: "a".repeat(60),
    expertise: ["x", "y", "z"],
    reason: "r".repeat(40),
    preferred_ig_ids: ["ig1"],
  };
  const errorPaths = (edit: object) => {
    const result = OnboardingFormSchema.safeParse({ ...values, ...edit });
    return result.success ? [] : result.error.issues.map((i) => i.path[0]);
  };

  it("accepts only LinkedIn profile links, as the backend does", () => {
    expect(errorPaths({ linkedin_url: "" })).toEqual([]);
    expect(
      errorPaths({ linkedin_url: "https://www.linkedin.com/in/asha" }),
    ).toEqual([]);
    expect(
      errorPaths({ linkedin_url: "https://www.linkedin.com/company/acme" }),
    ).toEqual(["linkedin_url"]);
  });

  it("enforces the backend length limits", () => {
    expect(errorPaths({ about: "a".repeat(1001) })).toEqual(["about"]);
    expect(errorPaths({ reason: "r".repeat(1001) })).toEqual(["reason"]);
    expect(errorPaths({ expertise: ["x", "y", "z".repeat(5000)] })).toEqual([
      "expertise",
    ]);
  });
});
