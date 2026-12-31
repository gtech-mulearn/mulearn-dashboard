import type {
  CampusScoreLog,
  CvpTaskStatus,
  SubmissionStatus,
} from "../schemas";
import { CVP_STATUS_LABELS, STATUS_LABELS } from "./labels";

const CVP_FIELDS: Record<string, string> = {
  title: "Title",
  description: "Description",
  deliverables: "Deliverables",
  start_date: "Start date",
  end_date: "End date",
  status: "Status",
};

/** What one log row changed, one line per field. */
export function describeLog(log: CampusScoreLog): string[] {
  const { entity_name, old_data, new_data, remarks } = log;
  if (entity_name === "campus_cvp_task") {
    if (remarks === "deleted") return ["Deleted"];
    if (!old_data) return [`Created: ${new_data?.title ?? "untitled"}`];
  }
  const show = (key: string, value: unknown) => {
    if (value === null || value === undefined) return "none";
    if (key !== "status") return String(value);
    return (
      STATUS_LABELS[value as SubmissionStatus] ??
      CVP_STATUS_LABELS[value as CvpTaskStatus] ??
      String(value)
    );
  };
  return Object.entries(new_data ?? {}).map(
    ([key, value]) =>
      `${CVP_FIELDS[key] ?? key}: ${show(key, old_data?.[key])} → ${show(key, value)}`,
  );
}
