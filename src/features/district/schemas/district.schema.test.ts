import { describe, expect, it } from "vitest";
import {
  DistrictCollegeItemSchema,
  DistrictDetailsSchema,
  DistrictStudentItemSchema,
  DistrictTopCampusItemSchema,
} from "./district.schema";

// The rows below are the doc-test answers of mulearn-rs
// crates/campus/src/region/ (details.rs, students.rs, colleges.rs, top.rs).
describe("district schemas against the Rust answers", () => {
  it("keeps an unranked district's rank null, not 0", () => {
    expect(
      DistrictDetailsSchema.parse({
        district: "Kollam",
        zone: "South",
        rank: null,
        district_lead: null,
        karma: 0,
        total_members: 3,
        active_members: 1,
      }),
    ).toMatchObject({ rank: null, district_lead: null, karma: 0 });
    expect(
      DistrictDetailsSchema.parse({
        district: "Kollam",
        zone: "South",
        rank: 4,
        district_lead: "Asha",
        karma: 120,
        total_members: 3,
        active_members: 1,
      }).rank,
    ).toBe(4);
  });

  it("parses a student row with no user_id, keeping null karma, rank and level", () => {
    expect(
      DistrictStudentItemSchema.parse({
        full_name: "Asha, K",
        muid: "asha@mulearn",
        karma: null,
        rank: null,
        level: null,
      }),
    ).toEqual({
      full_name: "Asha, K",
      muid: "asha@mulearn",
      karma: null,
      rank: null,
      level: null,
    });
    expect(
      DistrictStudentItemSchema.parse({
        full_name: "Binu",
        muid: "binu@mulearn",
        karma: 40,
        rank: 3,
        level: "2",
      }),
    ).toMatchObject({ karma: 40, rank: 3, level: "2" });
  });

  it("parses a college row with no lead_number", () => {
    const row = DistrictCollegeItemSchema.parse({
      id: "o",
      title: "CET",
      code: "CET1",
      level: "3",
      lead: "Asha",
    });
    expect(row).toEqual({
      id: "o",
      title: "CET",
      code: "CET1",
      level: 3,
      lead: "Asha",
    });
  });

  it("parses a top campus entry", () => {
    expect(
      DistrictTopCampusItemSchema.parse({
        rank: 2,
        campus_code: "KTM",
        karma: 7,
      }),
    ).toEqual({ rank: 2, campus_code: "KTM", karma: 7 });
  });
});
