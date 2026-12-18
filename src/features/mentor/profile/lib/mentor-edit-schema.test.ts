import { describe, expect, it } from "vitest";
import { getMentorEditSchema } from "./mentor-edit-schema";

const values = {
  full_name: "Asha",
  about: "",
  expertise: [],
  preferred_ig_ids: ["a"],
  org: "",
  org_reason: "",
  linkedin: "",
};

function errorPaths(
  edit: Partial<typeof values>,
  current: Parameters<typeof getMentorEditSchema>[0] = {
    preferred_ig_ids: ["a"],
  },
) {
  const result = getMentorEditSchema(current).safeParse({ ...values, ...edit });
  return result.success ? [] : result.error.issues.map((i) => i.path[0]);
}

describe("getMentorEditSchema", () => {
  it("lets a mentor with no saved IGs edit other fields", () => {
    expect(
      errorPaths(
        { about: "new", preferred_ig_ids: [] },
        { preferred_ig_ids: [] },
      ),
    ).toEqual([]);
  });

  it("requires 1 to 5 IGs when the selection changes", () => {
    expect(errorPaths({ preferred_ig_ids: [] })).toEqual(["preferred_ig_ids"]);
    expect(
      errorPaths({ preferred_ig_ids: ["a", "b", "c", "d", "e", "f"] }),
    ).toEqual(["preferred_ig_ids"]);
    expect(errorPaths({ preferred_ig_ids: ["b"] })).toEqual([]);
  });

  it("accepts only LinkedIn profile links, as the backend does", () => {
    expect(
      errorPaths({ linkedin: "https://www.linkedin.com/in/asha-k/" }),
    ).toEqual([]);
    expect(
      errorPaths({ linkedin: "https://www.linkedin.com/company/acme" }),
    ).toEqual(["linkedin"]);
  });

  it("does not block on an old LinkedIn value that was not touched", () => {
    expect(
      errorPaths(
        { about: "new", linkedin: "asha" },
        { linkedin: "asha", preferred_ig_ids: ["a"] },
      ),
    ).toEqual([]);
  });

  it("enforces the backend length limits", () => {
    expect(errorPaths({ about: "x".repeat(1000) })).toEqual([]);
    expect(errorPaths({ about: "x".repeat(1001) })).toEqual(["about"]);
    expect(errorPaths({ org: "org-1", org_reason: "x".repeat(1001) })).toEqual([
      "org_reason",
    ]);
  });

  it("asks for a reason when the company changes", () => {
    expect(errorPaths({ org: "org-1" })).toEqual(["org_reason"]);
  });
});
