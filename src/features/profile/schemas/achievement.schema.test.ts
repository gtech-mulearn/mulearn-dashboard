import { describe, expect, it } from "vitest";
import { UserAchievementsResponseSchema } from "./achievement.schema";

const achievement = {
  id: "a-1",
  achievement_name: "First task",
  description: null,
  icon: null,
  level_id: null,
  tags: [],
  template_id: null,
};

function envelope(rows: unknown[]) {
  return { hasError: false, statusCode: 200, message: {}, response: rows };
}

describe("UserAchievementsResponseSchema", () => {
  // mulearn-rs crates/achievements/src/holders.rs: keys are id, achievement,
  // is_issued and vc_url, with no user_id (W2-IGA-48).
  it("parses the Rust holdings list, which has no user_id", () => {
    const parsed = UserAchievementsResponseSchema.safeParse(
      envelope([{ id: "h-1", achievement, is_issued: true, vc_url: null }]),
    );
    expect(parsed.success).toBe(true);
    expect(parsed.data?.response[0]).not.toHaveProperty("user_id");
  });

  it("still parses Django's list, which has user_id", () => {
    const parsed = UserAchievementsResponseSchema.safeParse(
      envelope([
        {
          id: "h-1",
          user_id: "u-1",
          achievement,
          is_issued: false,
          vc_url: null,
        },
      ]),
    );
    expect(parsed.success).toBe(true);
    expect(parsed.data?.response[0].user_id).toBe("u-1");
  });
});
