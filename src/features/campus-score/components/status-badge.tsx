import { Badge } from "@/components/ui/badge";
import { STATUS_LABELS, STATUS_VARIANTS } from "../lib/labels";
import type { SubmissionStatus } from "../schemas";

export function StatusBadge({ status }: { status: SubmissionStatus }) {
  return (
    <Badge variant={STATUS_VARIANTS[status]} className="whitespace-nowrap">
      {STATUS_LABELS[status]}
    </Badge>
  );
}
