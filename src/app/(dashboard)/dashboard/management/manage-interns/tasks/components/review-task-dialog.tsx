"use client";

import { CheckCircle2, MessageSquareDot, Undo2 } from "lucide-react";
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
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  AppraisalResult,
  formatTaskStatus,
  isAwaitingLead,
  LateReasonDecision,
  RatingSelect,
  ReasonDialog,
  TaskKarmaChip,
  TaskStateBadge,
  TaskSubmissionSummary,
  type TLateReasonStatus,
  type TManageTask,
  type TTaskRating,
  useSendBackTask,
  useUpdateTask,
  useVerifyTask,
} from "@/features/intern";

const NOTE_MAX = 1000;
/** The submitted statuses belong to the intern. */
const LEAD_STATUSES = ["IN_PROGRESS", "ON_HOLD"];

const bodyCls =
  "space-y-4 py-3 my-2 pr-1 max-h-[60vh] overflow-y-auto w-full min-w-0";
const labelCls = "text-xs font-medium text-muted-foreground";

type TBodyProps = { task: TManageTask; onClose: () => void };

/** Submitted, or returned by the Appraiser: verify it or send it back. */
function VerifyBody({ task, onClose }: TBodyProps) {
  const verifyMutation = useVerifyTask();
  const sendBackMutation = useSendBackTask();
  const [lateDecision, setLateDecision] = useState<TLateReasonStatus | null>(
    task.late_reason_status,
  );
  const [rating, setRating] = useState<TTaskRating | null>(
    task.lead_suggested_rating,
  );
  const [comment, setComment] = useState(task.lead_comment ?? "");
  const [sendBackOpen, setSendBackOpen] = useState(false);

  const isLate = task.days_late > 0;
  const needsDecision = isLate && !!task.late_reason && !lateDecision;
  const isPending = verifyMutation.isPending || sendBackMutation.isPending;

  const handleVerify = () => {
    verifyMutation.mutate(
      {
        id: task.id,
        payload: {
          late_reason_status: isLate ? (lateDecision ?? undefined) : undefined,
          suggested_rating: rating ?? undefined,
          comment: comment.trim() || undefined,
        },
      },
      { onSuccess: onClose },
    );
  };

  return (
    <>
      <div className={bodyCls}>
        <TaskSubmissionSummary
          // The Lead's own rating and comment are in the form below.
          task={{ ...task, lead_suggested_rating: null, lead_comment: null }}
        />
        {isLate && (
          <LateReasonDecision
            task={task}
            value={lateDecision}
            onChange={setLateDecision}
            required={!!task.late_reason}
            disabled={isPending}
          />
        )}
        <RatingSelect
          label="Suggested rating (optional)"
          value={rating}
          onChange={setRating}
          optional
          disabled={isPending}
        />
        <div className="space-y-1.5">
          <Label htmlFor="verify-comment" className={labelCls}>
            Comment for the Appraiser (optional)
          </Label>
          <Textarea
            id="verify-comment"
            value={comment}
            maxLength={NOTE_MAX}
            onChange={(e) => setComment(e.target.value)}
            disabled={isPending}
            className="min-h-[80px] resize-none text-sm"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Verifying sends the task to the Appraiser, who decides the karma.
        </p>
      </div>
      <DialogFooter className="pt-4 border-t border-border/20 flex-wrap gap-2">
        <Button
          variant="outline"
          onClick={() => setSendBackOpen(true)}
          disabled={isPending}
          className="font-bold gap-2"
        >
          <Undo2 className="w-4 h-4" /> Send back
        </Button>
        <Button
          onClick={handleVerify}
          disabled={isPending || needsDecision}
          className="bg-success hover:bg-success/90 text-white font-bold gap-2"
        >
          {verifyMutation.isPending ? (
            <Spinner className="w-4 h-4" />
          ) : (
            <CheckCircle2 className="w-4 h-4" />
          )}
          Verify
        </Button>
      </DialogFooter>
      <ReasonDialog
        open={sendBackOpen}
        onOpenChange={setSendBackOpen}
        title="Send back to the intern?"
        description="The task goes back to In Progress. The intern sees your note."
        label="What needs to change"
        maxLength={NOTE_MAX}
        confirmLabel="Send back"
        isPending={sendBackMutation.isPending}
        onConfirm={(note) =>
          sendBackMutation.mutate({ id: task.id, note }, { onSuccess: onClose })
        }
      />
    </>
  );
}

/** Not submitted yet: the Lead can only change the status, with a remark. */
function StatusBody({ task, onClose }: TBodyProps) {
  const updateMutation = useUpdateTask(task.id);
  const [status, setStatus] = useState<string>(task.status);
  const [remark, setRemark] = useState(task.remark ?? "");

  const statusChanged = status !== task.status;
  const remarkChanged = remark.trim() !== (task.remark ?? "").trim();
  const needsRemark = statusChanged && !remark.trim();
  const statuses = LEAD_STATUSES.includes(task.status)
    ? LEAD_STATUSES
    : [task.status, ...LEAD_STATUSES];

  return (
    <>
      <div className={bodyCls}>
        <TaskSubmissionSummary task={{ ...task, remark: null }} />
        <div className="space-y-1.5">
          <Label htmlFor="review-status" className={labelCls}>
            Status
          </Label>
          <Select value={status} onValueChange={(v) => v && setStatus(v)}>
            <SelectTrigger
              id="review-status"
              className="w-full h-10 bg-background/50 border-border/50 font-medium text-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              {statuses.map((s) => (
                <SelectItem key={s} value={s} className="text-xs">
                  {formatTaskStatus(s)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="review-remark" className={labelCls}>
            Remark
            {statusChanged && <span className="text-destructive"> *</span>}
          </Label>
          <Textarea
            id="review-remark"
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            placeholder="The intern sees this"
            className="min-h-[80px] max-h-[150px] resize-none text-sm"
          />
        </div>
      </div>
      <DialogFooter className="pt-4 border-t border-border/20 flex-wrap gap-2">
        <Button variant="outline" onClick={onClose} className="font-bold">
          Cancel
        </Button>
        <Button
          disabled={
            updateMutation.isPending ||
            needsRemark ||
            (!statusChanged && !remarkChanged)
          }
          onClick={() =>
            updateMutation.mutate(
              {
                status: statusChanged ? status : undefined,
                // "" clears the remark.
                remark: remarkChanged ? remark.trim() : undefined,
              },
              { onSuccess: onClose },
            )
          }
          className="font-bold gap-2"
        >
          {updateMutation.isPending && <Spinner className="w-4 h-4" />}
          Save
        </Button>
      </DialogFooter>
    </>
  );
}

/** Verified: the Lead can't change it any more. */
function VerifiedBody({ task, onClose }: TBodyProps) {
  return (
    <>
      <div className={bodyCls}>
        <TaskSubmissionSummary task={task} />
        {task.appraisal && <AppraisalResult appraisal={task.appraisal} />}
        {task.appraisal_status === "PENDING" && (
          <p className="text-xs text-muted-foreground">
            Waiting for the Appraiser, who can approve it or return it to you.
          </p>
        )}
      </div>
      <DialogFooter className="pt-4 border-t border-border/20">
        <Button variant="outline" onClick={onClose} className="font-bold">
          Close
        </Button>
      </DialogFooter>
    </>
  );
}

export function ReviewTaskDialog({
  task,
  isLoading,
  onClose,
}: {
  task: TManageTask | null;
  /** True until the fresh server copy has loaded. */
  isLoading: boolean;
  onClose: () => void;
}) {
  const Body = task?.is_verified
    ? VerifiedBody
    : task && isAwaitingLead(task)
      ? VerifyBody
      : StatusBody;

  return (
    <Dialog open={!!task} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="w-full max-w-[calc(100%-2rem)] sm:max-w-lg border-border/40 bg-card backdrop-blur-xl"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader className="pr-8">
          <DialogTitle className="flex items-center gap-2 text-lg font-semibold break-words">
            <MessageSquareDot className="w-5 h-5 shrink-0 text-brand-blue" />
            {task?.title}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {task?.assigned_to_name || task?.assigned_to}
          </DialogDescription>
          {task && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <TaskStateBadge task={task} />
              {task.is_verified && <TaskKarmaChip task={task} />}
            </div>
          )}
        </DialogHeader>
        {isLoading ? (
          <div className="flex justify-center py-10">
            <Spinner className="w-6 h-6 text-brand-blue" />
          </div>
        ) : (
          task && <Body key={task.id} task={task} onClose={onClose} />
        )}
      </DialogContent>
    </Dialog>
  );
}
