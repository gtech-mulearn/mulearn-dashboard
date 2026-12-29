"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  AppraisalResult,
  ComplexityAnswers,
  calculateKarma,
  formatDateOnly,
  formatTeam,
  getLateCut,
  LateReasonDecision,
  RatingSelect,
  ReasonDialog,
  type TAppraisalTask,
  TASK_COMPLEXITIES,
  TaskSubmissionSummary,
  type TLateReasonStatus,
  type TTaskComplexity,
  type TTaskRating,
  useApproveTask,
  useIsInternAdmin,
  useReturnTask,
  useRevertAppraisal,
} from "@/features/intern";
import { AppraisalFlags } from "./appraisal-flags";

const REASON_MAX = 500;
const NOTE_MAX = 1000;
const bodyCls =
  "space-y-4 py-3 pr-1 max-h-[60vh] overflow-y-auto w-full min-w-0";
const labelCls = "text-xs font-medium text-muted-foreground";

type TBodyProps = { task: TAppraisalTask; onClose: () => void };

function TaskDetails({ task }: { task: TAppraisalTask }) {
  return (
    <>
      <p className="whitespace-pre-wrap break-words text-sm text-foreground">
        {task.description}
      </p>
      <TaskSubmissionSummary task={task} />
      <div className="space-y-3 rounded-xl border border-border/40 bg-background/40 p-4">
        <p className="text-sm font-semibold">
          Lead's complexity: {task.complexity}
          {task.suggested_complexity &&
            task.suggested_complexity !== task.complexity && (
              <span className="text-xs font-medium text-muted-foreground">
                {" "}
                (suggested {task.suggested_complexity})
              </span>
            )}
        </p>
        {task.complexity_override_reason && (
          <p className="text-xs text-muted-foreground">
            Lead's reason: {task.complexity_override_reason}
          </p>
        )}
        {task.complexity_answers && (
          <ComplexityAnswers answers={task.complexity_answers} />
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {task.intern?.full_name ?? "This intern"}'s week (
        {formatDateOnly(task.week.start)} – {formatDateOnly(task.week.end)}):{" "}
        {task.week_total.appraised_tasks} appraised for {task.week_total.karma}{" "}
        karma, {task.week_total.pending_tasks} waiting.
      </p>
    </>
  );
}

function PendingBody({ task, onClose }: TBodyProps) {
  const approveMutation = useApproveTask();
  const returnMutation = useReturnTask();
  // The Appraiser must choose a level when the Lead never scored one.
  const isUnscored = task.flags.includes("NO_QUESTIONNAIRE");
  const [complexity, setComplexity] = useState<TTaskComplexity | null>(
    isUnscored ? null : task.complexity,
  );
  const [rating, setRating] = useState<TTaskRating | null>(
    task.lead_suggested_rating,
  );
  const [lateDecision, setLateDecision] = useState<TLateReasonStatus | null>(
    task.late_reason_status,
  );
  const [reason, setReason] = useState("");
  const [returnOpen, setReturnOpen] = useState(false);

  const isLate = task.days_late > 0;
  const changesLead =
    (complexity !== null && complexity !== task.complexity) ||
    (task.lead_suggested_rating !== null &&
      rating !== null &&
      rating !== task.lead_suggested_rating) ||
    (isLate &&
      task.late_reason_status !== null &&
      lateDecision !== task.late_reason_status);
  const lateCut = getLateCut(task.days_late, lateDecision);
  const isPending = approveMutation.isPending || returnMutation.isPending;
  const canSubmit =
    complexity !== null &&
    rating !== null &&
    (!isLate || lateDecision !== null) &&
    (!changesLead || !!reason.trim());

  const handleApprove = () => {
    if (!complexity || !rating) return;
    approveMutation.mutate(
      {
        id: task.id,
        payload: {
          rating,
          complexity:
            isUnscored || complexity !== task.complexity
              ? complexity
              : undefined,
          late_reason_status: isLate ? (lateDecision ?? undefined) : undefined,
          reason: changesLead ? reason.trim() : undefined,
        },
      },
      { onSuccess: onClose },
    );
  };

  return (
    <>
      <div className={bodyCls}>
        <TaskDetails task={task} />
        {task.can_appraise && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="appraisal-complexity" className={labelCls}>
                  Complexity <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={complexity ?? ""}
                  onValueChange={(v) =>
                    v && setComplexity(v as TTaskComplexity)
                  }
                  disabled={isPending}
                >
                  <SelectTrigger
                    id="appraisal-complexity"
                    className="h-10 w-full rounded-xl border-border/50 bg-background/50 text-xs font-medium"
                  >
                    <SelectValue placeholder="Choose a level" />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    {TASK_COMPLEXITIES.map((level) => (
                      <SelectItem key={level} value={level} className="text-xs">
                        {level}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <RatingSelect
                label="Rating"
                value={rating}
                onChange={setRating}
                disabled={isPending}
              />
            </div>
            {isLate && (
              <LateReasonDecision
                task={task}
                value={lateDecision}
                onChange={setLateDecision}
                required
                disabled={isPending}
              />
            )}
            {changesLead && (
              <div className="space-y-1.5">
                <Label htmlFor="appraisal-reason" className={labelCls}>
                  Why are you changing what the Lead set?{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  id="appraisal-reason"
                  value={reason}
                  maxLength={REASON_MAX}
                  onChange={(e) => setReason(e.target.value)}
                  disabled={isPending}
                  className="min-h-20 resize-none text-sm"
                />
              </div>
            )}
            <div
              aria-live="polite"
              className="flex items-center justify-between rounded-xl border border-success/30 bg-success/5 p-4"
            >
              <span className="text-sm font-medium">
                Karma
                {lateCut > 0 && (
                  <span className="text-xs text-muted-foreground">
                    {" "}
                    ({lateCut}% taken off for the delay)
                  </span>
                )}
              </span>
              <span className="text-xl font-bold tabular-nums text-success">
                {complexity && rating
                  ? calculateKarma(complexity, rating, lateCut)
                  : "—"}
              </span>
            </div>
          </>
        )}
        {!task.can_appraise && task.blocked_reason && (
          <p className="rounded-xl border border-warning/30 bg-warning/5 p-3 text-xs">
            {task.blocked_reason}
          </p>
        )}
      </div>
      <DialogFooter className="gap-2 border-t border-border/20 pt-4">
        {task.can_appraise ? (
          <>
            <Button
              variant="outline"
              onClick={() => setReturnOpen(true)}
              disabled={isPending}
            >
              Return to Lead
            </Button>
            <Button onClick={handleApprove} disabled={!canSubmit || isPending}>
              {approveMutation.isPending
                ? "Approving..."
                : changesLead
                  ? "Approve with changes"
                  : "Approve"}
            </Button>
          </>
        ) : (
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        )}
      </DialogFooter>
      <ReasonDialog
        open={returnOpen}
        onOpenChange={setReturnOpen}
        title="Return to the Lead?"
        description="The Lead reviews the task again. No karma is given yet."
        label="Note for the Lead"
        maxLength={NOTE_MAX}
        confirmLabel="Return"
        isPending={returnMutation.isPending}
        onConfirm={(note) =>
          returnMutation.mutate({ id: task.id, note }, { onSuccess: onClose })
        }
      />
    </>
  );
}

function AppraisedBody({ task, onClose }: TBodyProps) {
  const isAdmin = useIsInternAdmin();
  const revertMutation = useRevertAppraisal();
  const [revertOpen, setRevertOpen] = useState(false);

  return (
    <>
      <div className={bodyCls}>
        {task.appraisal && <AppraisalResult appraisal={task.appraisal} />}
        <TaskDetails task={task} />
      </div>
      <DialogFooter className="gap-2 border-t border-border/20 pt-4">
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
        {isAdmin && (
          <Button variant="destructive" onClick={() => setRevertOpen(true)}>
            Revert
          </Button>
        )}
      </DialogFooter>
      <ReasonDialog
        open={revertOpen}
        onOpenChange={setRevertOpen}
        title="Revert this appraisal?"
        description={`${task.karma_awarded ?? 0} karma is taken back from ${
          task.intern?.full_name ?? "the intern"
        }.`}
        maxLength={REASON_MAX}
        confirmLabel="Revert"
        destructive
        isPending={revertMutation.isPending}
        onConfirm={(reason) =>
          revertMutation.mutate({ id: task.id, reason }, { onSuccess: onClose })
        }
      />
    </>
  );
}

export function AppraiseDialog({
  task,
  onClose,
}: {
  task: TAppraisalTask | null;
  onClose: () => void;
}) {
  const Body =
    task?.appraisal_status === "APPROVED" ? AppraisedBody : PendingBody;
  return (
    <Dialog open={!!task} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="w-full max-w-[calc(100%-2rem)] bg-card sm:max-w-2xl"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader className="pr-8">
          <DialogTitle className="break-words text-lg font-semibold">
            {task?.title}
          </DialogTitle>
          <DialogDescription>
            {task?.intern?.full_name ?? "Former intern"} ·{" "}
            {formatTeam(task?.team)}
            {task?.verified_by &&
              ` · Verified by ${task.verified_by.full_name}`}
          </DialogDescription>
          {task && <AppraisalFlags task={task} />}
        </DialogHeader>
        {task && <Body key={task.id} task={task} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}
