/**
 * Backend paths the tasks feature calls (issue 0038).
 *
 * 📍 src/features/tasks/api/paths.ts
 *
 * Moved here from the `admin.tasks` group of src/api/endpoints.ts. Paths that code outside the
 * feature also uses stay in src/api/endpoints.ts and are referenced from there.
 */

import { endpoints } from "@/api";
import { definePaths, seg } from "@/api/paths";

export const taskPaths = definePaths({
  /** GET/POST - List tasks or Create task */
  base: "/api/v1/dashboard/task/",
  /** GET - List tasks pre-filtered to active: true (server-side, paginated correctly) */
  active: "/api/v1/dashboard/task/active/",
  /** GET - List tasks pre-filtered to active: false (server-side, paginated correctly) */
  inactive: "/api/v1/dashboard/task/inactive/",
  /** GET - Retrieve Task Public List. company-tasks uses it too, so it stays in endpoints.ts. */
  publicList: endpoints.admin.tasks.publicList,
  /** GET/PUT/DELETE - Single task operations */
  detail: (taskId: string) => `/api/v1/dashboard/task/${seg(taskId)}/`,
  /** GET - List tasks awaiting admin review */
  pending: "/api/v1/dashboard/task/pending/",
  /** PATCH - Approve or reject a pending task */
  review: (taskId: string) => `/api/v1/dashboard/task/${seg(taskId)}/review/`,
  /** GET - Task types. company-tasks uses it too, so it stays in endpoints.ts. */
  taskTypes: endpoints.admin.tasks.taskTypes,
  /** POST - Create a task type */
  taskTypeCreate: "/api/v1/dashboard/task/list-task-type/",
  /** PUT/DELETE - Single task type */
  taskTypeDetail: (id: string) =>
    `/api/v1/dashboard/task/task-type/${seg(id)}/`,
  import: "/api/v1/dashboard/task/import/",
  template: "/api/v1/dashboard/task/base-template/",
  csv: "/api/v1/dashboard/task/csv/",
  levels: "/api/v1/dashboard/task/level/",
  igs: "/api/v1/dashboard/task/ig/",
  organizations: "/api/v1/dashboard/task/organization/",
  channels: "/api/v1/dashboard/task/channel/",
  types: "/api/v1/dashboard/task/task-types/",
  /** GET - Linkable events for the task "Event" picker (id, title, start_datetime) */
  events: "/api/v1/dashboard/events/meta/linkable-events/",
  /** GET - Skills dropdown. company-jobs uses it too, so it stays in endpoints.ts. */
  skills: endpoints.admin.tasks.skills,
} as const);
