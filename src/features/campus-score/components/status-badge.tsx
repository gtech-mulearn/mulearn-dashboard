import { Badge } from "@/components/ui/badge";
import {
  CVP_STATUS_LABELS,
  STATUS_LABELS,
  STATUS_VARIANTS,
} from "../lib/labels";
import type { CvpTaskStatus, SubmissionStatus } from "../schemas";

export function StatusBadge({ status }: { status: SubmissionStatus }) {
  return (
    <Badge variant={STATUS_VARIANTS[status]} className="whitespace-nowrap">
      {STATUS_LABELS[status]}
    </Badge>
  );
}

export function CvpStatusBadge({ status }: { status: CvpTaskStatus }) {
  return (
    <Badge variant={status === "ACTIVE" ? "success" : "secondary"}>
      {CVP_STATUS_LABELS[status]}
    </Badge>
  );
}
