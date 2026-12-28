"use client";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  formatTaskStatus,
  isAwaitingLead,
  type TInternTask,
} from "@/features/intern";

export const EDITABLE_STATUSES: TInternTask["status"][] = [
  "IN_PROGRESS",
  "ON_HOLD",
  "WAITING_FOR_REVIEW",
  "COMPLETED",
];

/**
 * The status select before a task is submitted, then an edit button until it
 * is verified. Nothing after that.
 */
export function TaskStatusControl({
  task,
  onStatusChange,
  onEditSubmission,
  disabled,
}: {
  task: TInternTask;
  onStatusChange: (task: TInternTask, status: TInternTask["status"]) => void;
  onEditSubmission: (task: TInternTask) => void;
  disabled?: boolean;
}) {
  if (task.is_verified) return null;

  if (isAwaitingLead(task)) {
    return (
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => onEditSubmission(task)}
        className="text-xs"
      >
        Edit submission
      </Button>
    );
  }

  return (
    <Select
      value={EDITABLE_STATUSES.includes(task.status) ? task.status : ""}
      onValueChange={(v) =>
        v && onStatusChange(task, v as TInternTask["status"])
      }
      disabled={disabled}
    >
      <SelectTrigger
        aria-label={`Status of ${task.title}`}
        className="h-8 font-medium text-xs w-fit min-w-[110px] px-3 border-border/50 bg-background/50 rounded-lg"
      >
        <SelectValue placeholder={formatTaskStatus(task.status)} />
      </SelectTrigger>
      <SelectContent
        position="popper"
        className="bg-card font-medium border-border/60"
      >
        {EDITABLE_STATUSES.map((status) => (
          <SelectItem key={status} value={status} className="text-xs">
            {formatTaskStatus(status)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
