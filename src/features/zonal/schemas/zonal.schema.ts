import { z } from "zod";

export const PaginatedDataSchema = <T extends z.ZodTypeAny>(schema: T) =>
  z.object({
    data: z.array(schema).default([]),
    pagination: z
      .object({
        count: z.number().default(0),
        totalPages: z.number().default(1),
        isNext: z.boolean().default(false),
        isPrev: z.boolean().default(false),
        nextPage: z.number().nullable().optional(),
      })
      .optional(),
  });

// Rows, cards and charts of mulearn-rs crates/campus/src/region/ (students.rs,
// colleges.rs, details.rs, top.rs, levels.rs). A member without a wallet has
// no karma and no rank, and a region without members is not ranked: both are
// null. Rows carry no `user_id` and colleges no `lead_number` (W3-ZD-10).
export const StudentList = z.object({
  full_name: z.string(),
  muid: z.string(),
  karma: z.number().int().nullable(),
  rank: z.number().int().nullable(),
  level: z.string().nullable(),
});
export type StudentData = z.infer<typeof StudentList>;
export const StudentListSchema = PaginatedDataSchema(StudentList);

export const CollegeList = z.object({
  id: z.string().uuid(),
  title: z.string(),
  code: z.string(),
  level: z.coerce.number().int().nullable(),
  lead: z.string().nullable(),
});
export type CollegeData = z.infer<typeof CollegeList>;
export const CollegeListSchema = PaginatedDataSchema(CollegeList);

export const ZoneDetailsSchema = z.object({
  zone: z.string(),
  rank: z.number().int().nullable(),
  zonal_lead: z.string().nullable(),
  karma: z.number().int(),
  total_members: z.number().int(),
  active_members: z.number().int(),
});
export const ZoneSchema = ZoneDetailsSchema;

export const TopDistrict = z.object({
  district: z.string(),
  rank: z.number().int(),
  karma: z.number().int(),
});
export const TopDistrictSchema = z.array(TopDistrict);

export const StudentLevel = z.object({
  level_order: z.number().int(),
  students_count: z.number().int(),
});
export const StudentLevelSchema = z.array(StudentLevel);
