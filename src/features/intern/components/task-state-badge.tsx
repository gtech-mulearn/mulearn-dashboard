import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { TInternTask } from "../types";
import {
  getTaskState,
  TASK_STATE_LABELS,
  type TTaskState,
  type TTaskStateInput,
} from "../utils/task-state";

const STATE_STYLES: Record<TTaskState, string> = {
  NOT_STARTED: "text-muted-foreground border-border",
  IN_PROGRESS: "bg-brand-blue/10 border-brand-blue/30 text-brand-blue",
  ON_HOLD: "text-muted-foreground border-border",
  OVERDUE: "bg-destructive/10 border-destructive/30 text-destructive",
  WAITING_FOR_LEAD: "bg-warning/10 border-warning/30 text-warning",
  RETURNED: "bg-destructive/10 border-destructive/30 text-destructive",
  WAITING_FOR_APPRAISAL:
    "bg-brand-purple/10 border-brand-purple/30 text-brand-purple",
  APPRAISED: "bg-success/10 border-success/30 text-success",
  VERIFIED: "bg-success/10 border-success/30 text-success",
};

/** Where a task is between "Not Started" and "Appraised". */
export function TaskStateBadge({
  task,
  className,
}: {
  task: TTaskStateInput;
  className?: string;
}) {
  const state = getTaskState(task);
  return (
    <Badge
      variant="outline"
      className={cn(
        "rounded-full text-xs font-semibold",
        STATE_STYLES[state],
        className,
      )}
    >
      {TASK_STATE_LABELS[state]}
    </Badge>
  );
}

/** Credited karma, or the estimate while the task waits for appraisal. */
export function TaskKarmaChip({
  task,
}: {
  task: Pick<TInternTask, "pending_karma" | "karma_awarded">;
}) {
  const isPending = task.pending_karma !== null && !task.karma_awarded;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded px-1.5 py-0.5 text-xs font-semibold",
        isPending ? "bg-warning/10 text-warning" : "bg-success/10 text-success",
      )}
    >
      {isPending
        ? `~${task.pending_karma} Karma pending`
        : `+${task.karma_awarded ?? 0} Karma`}
    </span>
  );
}
