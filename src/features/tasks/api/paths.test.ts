import { describe, expect, it } from "vitest";
import { endpoints } from "@/api";
import { itMakesOnlyGatewayPaths } from "@/test-utils/gateway-paths";
import { taskPaths } from "./paths";

describe("taskPaths", () => {
  it("keeps every tasks URL exactly as it was in src/api/endpoints.ts", () => {
    expect(taskPaths).toMatchInlineSnapshot(`
      {
        "active": "/api/v1/dashboard/task/active/",
        "base": "/api/v1/dashboard/task/",
        "channels": "/api/v1/dashboard/task/channel/",
        "csv": "/api/v1/dashboard/task/csv/",
        "detail": [Function],
        "events": "/api/v1/dashboard/events/meta/linkable-events/",
        "igs": "/api/v1/dashboard/task/ig/",
        "import": "/api/v1/dashboard/task/import/",
        "inactive": "/api/v1/dashboard/task/inactive/",
        "levels": "/api/v1/dashboard/task/level/",
        "organizations": "/api/v1/dashboard/task/organization/",
        "pending": "/api/v1/dashboard/task/pending/",
        "publicList": "/api/v1/dashboard/task/list/",
        "review": [Function],
        "skills": "/api/v1/dashboard/skill/dropdown/",
        "taskTypeCreate": "/api/v1/dashboard/task/list-task-type/",
        "taskTypeDetail": [Function],
        "taskTypes": "/api/v1/dashboard/task/list-task-type/",
        "template": "/api/v1/dashboard/task/base-template/",
        "types": "/api/v1/dashboard/task/task-types/",
      }
    `);
    expect(taskPaths.detail("t1")).toBe("/api/v1/dashboard/task/t1/");
    expect(taskPaths.review("t1")).toBe("/api/v1/dashboard/task/t1/review/");
    expect(taskPaths.taskTypeDetail("k1")).toBe(
      "/api/v1/dashboard/task/task-type/k1/",
    );
  });

  it("reads the paths other features share from src/api/endpoints.ts", () => {
    expect(taskPaths.publicList).toBe(endpoints.admin.tasks.publicList);
    expect(taskPaths.taskTypes).toBe(endpoints.admin.tasks.taskTypes);
    expect(taskPaths.skills).toBe(endpoints.admin.tasks.skills);
    expect(Object.keys(endpoints.admin.tasks).sort()).toEqual([
      "publicList",
      "skills",
      "taskTypes",
    ]);
  });

  itMakesOnlyGatewayPaths("taskPaths", taskPaths);
});
