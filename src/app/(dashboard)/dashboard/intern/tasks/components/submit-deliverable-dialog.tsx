"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { type TInternTask, useUpdateTaskStatus } from "@/features/intern";

const LINK_MAX = 500;
const LATE_REASON_MAX = 1000;

export type TSubmission = {
  task: TInternTask;
  /** Null when editing a task that is already submitted. */
  status: TInternTask["status"] | null;
};

function getLinkError(link: string): string | null {
  if (!link) return "Please enter a submission URL";
  try {
    const { protocol } = new URL(link);
    return protocol === "http:" || protocol === "https:"
      ? null
      : "Submission link must start with http:// or https://";
  } catch {
    return "Please enter a valid URL (e.g. https://github.com/...)";
  }
}

function SubmitForm({
  task,
  status,
  onClose,
}: TSubmission & { onClose: () => void }) {
  const mutation = useUpdateTaskStatus();
  const [link, setLink] = useState(task.output_link ?? "");
  const [lateReason, setLateReason] = useState(task.late_reason ?? "");

  const isEditing = status === null;
  // `days_late` counts the first submission, so it stays after a send back.
  const asksReason = task.late_reason_required || task.days_late > 0;
  const isReasonRequired =
    task.late_reason_required || (asksReason && !!task.late_reason);

  const handleSubmit = (e: React.SyntheticEvent) => {
    e.preventDefault();
    const output_link = link.trim();
    const late_reason = lateReason.trim();
    const linkError = getLinkError(output_link);
    if (linkError) {
      toast.error(linkError);
      return;
    }
    if (isReasonRequired && !late_reason) {
      toast.error("Please give a reason for the delay");
      return;
    }
    mutation.mutate(
      {
        id: task.id,
        status: status ?? undefined,
        outputLink: output_link,
        lateReason: asksReason && late_reason ? late_reason : undefined,
      },
      { onSuccess: onClose },
    );
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="space-y-4 pt-4">
        <div className="space-y-1.5">
          <Label
            htmlFor="output-link-input"
            className="text-xs font-medium text-muted-foreground"
          >
            Submission link <span className="text-destructive">*</span>
          </Label>
          <Input
            id="output-link-input"
            type="url"
            required
            maxLength={LINK_MAX}
            placeholder="https://github.com/... or similar"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            className="bg-background/50 border-border/50 font-medium focus-visible:ring-brand-blue"
          />
        </div>
        {asksReason && (
          <div className="space-y-1.5">
            <Label
              htmlFor="late-reason-input"
              className="text-xs font-medium text-muted-foreground"
            >
              Reason for the delay
              {isReasonRequired && <span className="text-destructive"> *</span>}
            </Label>
            <Textarea
              id="late-reason-input"
              required={isReasonRequired}
              maxLength={LATE_REASON_MAX}
              value={lateReason}
              onChange={(e) => setLateReason(e.target.value)}
              className="min-h-[90px] resize-none text-sm"
            />
            <p className="text-xs text-muted-foreground">
              The deadline has passed. Late tasks earn less karma unless your
              reason is accepted.
            </p>
          </div>
        )}
      </div>
      <DialogFooter className="border-t border-border/20 pt-4 gap-2 mt-4">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          className="text-xs"
        >
          Cancel
        </Button>
        <Button type="submit" disabled={mutation.isPending} className="text-xs">
          {mutation.isPending
            ? "Submitting..."
            : isEditing
              ? "Save changes"
              : "Submit task"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function SubmitDeliverableDialog({
  submission,
  onClose,
}: {
  submission: TSubmission | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!submission} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-full max-w-[calc(100%-2rem)] sm:max-w-md border-border/40 bg-card/95 backdrop-blur-2xl shadow-2xl">
        <DialogHeader className="pb-4 border-b border-border/20">
          <DialogTitle className="text-xl font-semibold text-foreground">
            {submission?.status === null ? "Edit submission" : "Submit task"}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground mt-1">
            {submission?.status === null
              ? "You can change this until your Lead verifies the task."
              : "Once submitted, only your Lead can send the task back to you."}
          </DialogDescription>
        </DialogHeader>
        {submission && (
          <SubmitForm
            key={submission.task.id}
            {...submission}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
