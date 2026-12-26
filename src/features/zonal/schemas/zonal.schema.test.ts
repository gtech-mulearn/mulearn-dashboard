import { describe, expect, it } from "vitest";
import {
  CollegeListSchema,
  StudentLevelSchema,
  StudentListSchema,
  TopDistrictSchema,
  ZoneDetailsSchema,
} from "./zonal.schema";

// The rows below are the doc-test answers of mulearn-rs
// crates/campus/src/region/ (details.rs, students.rs, colleges.rs, top.rs).
const pagination = {
  count: 2,
  totalPages: 1,
  isNext: false,
  isPrev: false,
  nextPage: null,
};

describe("zonal schemas against the Rust answers", () => {
  it("parses the zone card, ranked and not ranked", () => {
    expect(
      ZoneDetailsSchema.parse({
        zone: "South",
        rank: 2,
        zonal_lead: "Asha",
        karma: 0,
        total_members: 3,
        active_members: 1,
      }).rank,
    ).toBe(2);
    expect(
      ZoneDetailsSchema.parse({
        zone: "South",
        rank: null,
        zonal_lead: null,
        karma: 0,
        total_members: 0,
        active_members: 0,
      }),
    ).toMatchObject({ rank: null, zonal_lead: null });
  });

  it("parses student rows with no user_id, and null karma, rank and level", () => {
    const page = StudentListSchema.parse({
      data: [
        {
          full_name: "Asha, K",
          muid: "asha@mulearn",
          karma: 40,
          rank: 3,
          level: null,
        },
        {
          full_name: "Binu",
          muid: "binu@mulearn",
          karma: null,
          rank: null,
          level: "2",
        },
      ],
      pagination,
    });
    expect(page.data).toHaveLength(2);
    expect(page.data[1]).toEqual({
      full_name: "Binu",
      muid: "binu@mulearn",
      karma: null,
      rank: null,
      level: "2",
    });
  });

  it("parses college rows with no lead_number and the level as text", () => {
    const page = CollegeListSchema.parse({
      data: [
        {
          id: "0b6f6c2e-5a41-4a8e-9f0e-1d2c3b4a5f60",
          title: "CET",
          code: "CET1",
          level: "3",
          lead: "Asha",
        },
        {
          id: "1c7a7d3f-6b52-4b9f-8a1f-2e3d4c5b6a71",
          title: "TKM",
          code: "TKM1",
          level: null,
          lead: null,
        },
      ],
      pagination,
    });
    expect(page.data[0].level).toBe(3);
    expect(page.data[1]).toMatchObject({ level: null, lead: null });
    expect(page.data[0]).not.toHaveProperty("lead_number");
  });

  it("parses the top districts and the levels", () => {
    expect(
      TopDistrictSchema.parse([{ district: "KTM", rank: 1, karma: 7 }]),
    ).toEqual([{ district: "KTM", rank: 1, karma: 7 }]);
    expect(
      StudentLevelSchema.parse([{ level_order: 1, students_count: 4 }]),
    ).toEqual([{ level_order: 1, students_count: 4 }]);
  });
});
