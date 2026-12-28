import { Badge } from "@/components/ui/badge";
import type { TAppraisalFlag, TAppraisalTask } from "@/features/intern";

const FLAG_LABELS: Record<TAppraisalFlag, string> = {
  COMPLEXITY_OVERRIDDEN: "Complexity changed by Lead",
  LATE: "Late",
  NO_QUESTIONNAIRE: "No complexity questions",
  LEAD_RATING_NOT_GOOD: "Lead's rating isn't Good",
};

/** Why a task needs its own look instead of a bulk approve. */
export function AppraisalFlags({ task }: { task: TAppraisalTask }) {
  const isPending = task.appraisal_status === "PENDING";
  return (
    <div className="flex flex-wrap gap-1.5">
      {isPending && task.is_overdue && (
        <Badge variant="destructive">Overdue</Badge>
      )}
      {isPending && task.needs_another_appraiser && (
        <Badge variant="destructive">No Appraiser can take this</Badge>
      )}
      {task.flags.map((flag) => (
        <Badge
          key={flag}
          variant="outline"
          className="border-warning/30 bg-warning/10 text-warning"
        >
          {FLAG_LABELS[flag]}
        </Badge>
      ))}
    </div>
  );
}
