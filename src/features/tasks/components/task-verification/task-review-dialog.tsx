"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { usePermissions } from "@/hooks/use-permissions";
import { ROLES } from "@/lib/auth/roles";
import { localInputToUtcIso } from "@/lib/datetime";
import { useReviewTask } from "../../hooks";
import type {
  ReviewActionValues,
  TaskReviewAction,
  TaskVerificationItem,
} from "../../schemas";

const ReasonSchema = z.object({
  reason: z.string().trim().min(1, "Add a reason so the requester knows why."),
});

type ReasonValues = z.infer<typeof ReasonSchema>;

const COPY: Record<
  Exclude<TaskReviewAction, "approve">,
  {
    title: string;
    description: string;
    label: string;
    placeholder: string;
    submit: string;
    pending: string;
  }
> = {
  reject: {
    title: "Reject Task",
    description: "Specify the reason for rejecting this task application.",
    label: "Rejection Reason",
    placeholder: "Explain why this task is being rejected…",
    submit: "Reject Task",
    pending: "Rejecting…",
  },
  request_changes: {
    title: "Request Changes",
    description:
      "Send the task back with what needs to change. It leaves the pending queue until the requester updates it.",
    label: "Requested Changes",
    placeholder: "e.g. Lower the karma to 200 and add submission criteria…",
    submit: "Request Changes",
    pending: "Sending…",
  },
};

interface TaskReviewDialogProps {
  task: TaskVerificationItem | null;
  action: TaskReviewAction;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

export function TaskReviewDialog({
  task,
  action,
  open,
  onOpenChange,
}: TaskReviewDialogProps) {
  const { mutate: review, isPending } = useReviewTask();
  const { hasRole } = usePermissions();
  const isAdmin = hasRole([ROLES.ADMIN]);

  // Admin-only optional approval overrides (never shown or sent for non-Admins).
  // Untouched fields stay omitted from the PATCH body so existing values
  // (e.g. a company task's usage_count) are never reset.
  const [showAdminSettings, setShowAdminSettings] = useState(false);
  const [usageCount, setUsageCount] = useState<string>("");
  const [variableKarma, setVariableKarma] = useState(false);
  const [variableKarmaTouched, setVariableKarmaTouched] = useState(false);
  const [bonusKarma, setBonusKarma] = useState<string>("");
  const [bonusTime, setBonusTime] = useState<string>("");
  const [clearBonusTime, setClearBonusTime] = useState(false);

  const reasonForm = useForm<ReasonValues>({
    resolver: zodResolver(ReasonSchema),
    defaultValues: { reason: "" },
  });

  const copy = action === "approve" ? null : COPY[action];

  function resetAdminOverrides() {
    setShowAdminSettings(false);
    setUsageCount("");
    setVariableKarma(false);
    setVariableKarmaTouched(false);
    setBonusKarma("");
    setBonusTime("");
    setClearBonusTime(false);
  }

  function onApproveSubmit() {
    if (!task) return;
    const payload: ReviewActionValues = { action: "approve" };

    if (isAdmin && showAdminSettings) {
      if (usageCount.trim() !== "") {
        const parsedUsage = Number.parseInt(usageCount, 10);
        if (Number.isFinite(parsedUsage) && parsedUsage >= 1) {
          payload.usage_count = parsedUsage;
        }
      }
      if (variableKarmaTouched) {
        payload.variable_karma = variableKarma;
      }
      if (bonusKarma.trim() !== "") {
        const parsedBonus = Number.parseInt(bonusKarma, 10);
        if (Number.isFinite(parsedBonus) && parsedBonus >= 0) {
          payload.bonus_karma = parsedBonus;
        }
      }
      if (clearBonusTime) {
        payload.bonus_time = null;
      } else if (bonusTime.trim() !== "") {
        const isoBonusTime = localInputToUtcIso(bonusTime.trim());
        if (isoBonusTime) {
          payload.bonus_time = isoBonusTime;
        }
      }
    }

    review(
      {
        taskId: task.id,
        data: payload,
      },
      {
        onSuccess: () => {
          resetAdminOverrides();
          onOpenChange(false);
        },
      },
    );
  }

  function onReasonSubmit(values: ReasonValues) {
    if (!task || action === "approve") return;
    review(
      {
        taskId: task.id,
        data: { action, reason: values.reason.trim() },
      },
      {
        onSuccess: () => {
          reasonForm.reset();
          onOpenChange(false);
        },
      },
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resetAdminOverrides();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col bg-card text-foreground border border-border">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">
            {copy ? copy.title : "Approve Task"}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {copy
              ? copy.description
              : "Are you sure you want to approve this task? This will make the task live."}
          </DialogDescription>
        </DialogHeader>

        {task && (
          <div className="flex-1 overflow-y-auto space-y-4 my-2 pr-2">
            <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h3 className="font-semibold text-base text-foreground">
                  {task.title}
                </h3>
                <Badge variant="outline" className="w-fit">
                  {task.hashtag}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                {task.description || "No description provided."}
              </p>
            </div>

            {task.rejection_reason && (
              <div className="rounded-lg border border-warning/30 bg-warning/10 p-3 space-y-1">
                <p className="text-xs font-semibold uppercase text-warning">
                  Previous Feedback
                </p>
                <p className="text-sm text-foreground whitespace-pre-wrap">
                  {task.rejection_reason}
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-xs font-semibold text-muted-foreground uppercase">
                  Karma
                </span>
                <p className="font-medium text-foreground">{task.karma}</p>
              </div>
              <div>
                <span className="text-xs font-semibold text-muted-foreground uppercase">
                  Type
                </span>
                <p className="font-medium text-foreground">
                  {task.type?.title || "—"}
                </p>
              </div>
              <div>
                <span className="text-xs font-semibold text-muted-foreground uppercase">
                  Interest Group
                </span>
                <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                  <p className="font-medium text-foreground">
                    {task.ig?.name || "—"}
                  </p>
                  {task.ig?.code && (
                    <Badge variant="outline" className="text-[10px] font-mono">
                      {task.ig.code}
                    </Badge>
                  )}
                  {task.ig?.category && (
                    <Badge
                      variant="secondary"
                      className="text-[10px] capitalize"
                    >
                      {task.ig.category}
                    </Badge>
                  )}
                </div>
              </div>
              <div>
                <span className="text-xs font-semibold text-muted-foreground uppercase">
                  Requested By
                </span>
                <p className="font-medium text-foreground">
                  {task.requested_by?.full_name || task.company_name || "—"}
                </p>
              </div>
            </div>

            {!copy && isAdmin && (
              <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-3">
                <button
                  type="button"
                  onClick={() => setShowAdminSettings((prev) => !prev)}
                  className="flex w-full items-center justify-between text-left text-sm font-medium text-foreground"
                >
                  <span>Task Settings (Admin only, optional)</span>
                  {showAdminSettings ? (
                    <ChevronUp className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  )}
                </button>

                {showAdminSettings && (
                  <div className="space-y-3 pt-2 border-t border-border/60">
                    <p className="text-xs text-muted-foreground">
                      Only fields you change are sent; untouched fields keep
                      their existing values.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="review-usage-count" className="text-xs">
                          Usage Count
                        </Label>
                        <Input
                          id="review-usage-count"
                          type="number"
                          min={1}
                          placeholder="Keep existing"
                          value={usageCount}
                          onChange={(e) => setUsageCount(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="review-bonus-karma" className="text-xs">
                          Bonus Karma
                        </Label>
                        <Input
                          id="review-bonus-karma"
                          type="number"
                          min={0}
                          placeholder="Keep existing"
                          value={bonusKarma}
                          onChange={(e) => setBonusKarma(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="review-bonus-time" className="text-xs">
                          Bonus Deadline (optional)
                        </Label>
                        <Input
                          id="review-bonus-time"
                          type="datetime-local"
                          disabled={clearBonusTime}
                          value={bonusTime}
                          onChange={(e) => {
                            setBonusTime(e.target.value);
                            if (e.target.value) setClearBonusTime(false);
                          }}
                        />
                        <div className="flex items-center gap-2 pt-1">
                          <Checkbox
                            id="review-clear-bonus-time"
                            checked={clearBonusTime}
                            onCheckedChange={(checked) => {
                              const shouldClear = checked === true;
                              setClearBonusTime(shouldClear);
                              if (shouldClear) setBonusTime("");
                            }}
                          />
                          <Label
                            htmlFor="review-clear-bonus-time"
                            className="text-xs font-normal text-muted-foreground"
                          >
                            Clear existing deadline
                          </Label>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 pt-5">
                        <Switch
                          id="review-variable-karma"
                          checked={variableKarma}
                          onCheckedChange={(checked) => {
                            setVariableKarma(checked);
                            setVariableKarmaTouched(true);
                          }}
                        />
                        <Label
                          htmlFor="review-variable-karma"
                          className="text-xs font-medium"
                        >
                          Variable Karma
                        </Label>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {copy ? (
          <Form {...reasonForm}>
            <form
              onSubmit={reasonForm.handleSubmit(onReasonSubmit)}
              className="space-y-4 pt-2 border-t border-border"
            >
              <FormField
                control={reasonForm.control}
                name="reason"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm font-medium text-foreground">
                      {copy.label}
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        rows={3}
                        placeholder={copy.placeholder}
                        className="bg-background border-border text-foreground focus-visible:ring-ring"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant={action === "reject" ? "destructive" : "default"}
                  disabled={isPending}
                >
                  {isPending ? copy.pending : copy.submit}
                </Button>
              </div>
            </form>
          </Form>
        ) : (
          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={onApproveSubmit}
              disabled={isPending}
            >
              {isPending ? "Approving…" : "Approve & Publish"}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
