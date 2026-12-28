"use client";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  TLateReasonStatus,
  TTaskKarmaFields,
  TTaskRating,
  TTaskReviewFields,
} from "../types";
import { RATING_OPTIONS } from "../utils/task-karma";

const NO_RATING = "NONE";
const triggerCls =
  "w-full h-10 bg-background/50 border-border/50 font-medium text-xs rounded-xl";

/** Whether a late submission loses karma. Render only when `days_late > 0`. */
export function LateReasonDecision({
  task,
  value,
  onChange,
  required,
  disabled,
}: {
  task: Pick<TTaskKarmaFields, "late_reason"> &
    Pick<TTaskReviewFields, "questionnaire_version">;
  value: TLateReasonStatus | null;
  onChange: (value: TLateReasonStatus) => void;
  required?: boolean;
  disabled?: boolean;
}) {
  // Interns couldn't give a reason on older tasks, so those may be accepted.
  const canAccept = !!task.late_reason || task.questionnaire_version === null;
  return (
    <div className="space-y-1.5">
      <Label
        htmlFor="late-reason-decision"
        className="text-xs font-medium text-muted-foreground"
      >
        Accept the delay?
        {required && <span className="text-destructive"> *</span>}
      </Label>
      <Select
        value={value ?? ""}
        onValueChange={(v) => v && onChange(v as TLateReasonStatus)}
        disabled={disabled}
      >
        <SelectTrigger id="late-reason-decision" className={triggerCls}>
          <SelectValue placeholder="Choose" />
        </SelectTrigger>
        <SelectContent position="popper">
          <SelectItem
            value="ACCEPTED"
            disabled={!canAccept}
            className="text-xs"
          >
            Accept: no karma taken off
          </SelectItem>
          <SelectItem value="NOT_ACCEPTED" className="text-xs">
            Don't accept: karma is reduced
          </SelectItem>
        </SelectContent>
      </Select>
      {!canAccept && (
        <p className="text-xs text-muted-foreground">
          The intern gave no reason, so the delay can't be accepted.
        </p>
      )}
    </div>
  );
}

export function RatingSelect({
  label,
  value,
  onChange,
  optional,
  disabled,
}: {
  label: string;
  value: TTaskRating | null;
  onChange: (value: TTaskRating | null) => void;
  /** Adds a "No rating" choice. */
  optional?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label
        htmlFor="task-rating"
        className="text-xs font-medium text-muted-foreground"
      >
        {label}
        {!optional && <span className="text-destructive"> *</span>}
      </Label>
      <Select
        value={value ?? (optional ? NO_RATING : "")}
        onValueChange={(v) =>
          v && onChange(v === NO_RATING ? null : (v as TTaskRating))
        }
        disabled={disabled}
      >
        <SelectTrigger id="task-rating" className={triggerCls}>
          <SelectValue placeholder="Choose a rating" />
        </SelectTrigger>
        <SelectContent position="popper">
          {optional && (
            <SelectItem value={NO_RATING} className="text-xs">
              No rating
            </SelectItem>
          )}
          {RATING_OPTIONS.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
              className="text-xs"
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
