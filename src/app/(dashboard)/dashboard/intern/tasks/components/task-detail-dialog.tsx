"use client";

import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AppraisalResult,
  getComplexityColor,
  TaskKarmaChip,
  TaskStateBadge,
  TaskSubmissionSummary,
  type TInternTask,
} from "@/features/intern";
import { TaskStatusControl } from "./task-status-control";

interface TaskDetailDialogProps {
  task: TInternTask | null;
  onClose: () => void;
  onStatusChange: (task: TInternTask, status: TInternTask["status"]) => void;
  onEditSubmission: (task: TInternTask) => void;
  isStatusUpdating?: boolean;
}

export function TaskDetailDialog({
  task,
  onClose,
  onStatusChange,
  onEditSubmission,
  isStatusUpdating = false,
}: TaskDetailDialogProps) {
  if (!task) return null;

  return (
    <Dialog open={!!task} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-full max-w-[calc(100%-2rem)] sm:max-w-2xl border-border/40 bg-card/95 backdrop-blur-2xl shadow-2xl">
        <DialogHeader className="pt-3 sm:pt-0 pr-8 pb-4 border-b border-border/20">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <DialogTitle className="text-xl font-semibold text-foreground break-all">
              {task.title}
            </DialogTitle>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Badge
                variant="outline"
                className={`text-xs font-semibold ${getComplexityColor(task.complexity)}`}
              >
                {task.complexity}
              </Badge>
              {task.team && (
                <Badge
                  variant="default"
                  className="text-xs font-semibold rounded-md px-2 py-0.5"
                >
                  {task.team.name}
                </Badge>
              )}
              <TaskKarmaChip task={task} />
              <Badge
                variant="default"
                className="text-xs font-semibold rounded-md px-2 py-0.5"
              >
                {task.category}
              </Badge>
            </div>
          </div>
          {task.hashtag && (
            <p className="text-xs font-mono text-brand-blue break-all">
              {task.hashtag}
            </p>
          )}
          <DialogDescription className="hidden">
            Task details and description view
          </DialogDescription>
        </DialogHeader>

        <div className="overflow-y-auto max-h-[calc(80vh-10rem)] space-y-6 pt-4 pr-1">
          {/* Description */}
          <div className="space-y-2">
            <h4 className="text-xs font-medium text-muted-foreground">
              Description
            </h4>
            <div className="p-4 rounded-xl border border-border/40 bg-background/40 max-h-[220px] overflow-y-auto w-full min-w-0">
              <p className="text-sm font-medium text-foreground whitespace-pre-wrap leading-relaxed break-all">
                {task.description || "No description provided."}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-medium text-muted-foreground">
              Submission
            </h4>
            <TaskSubmissionSummary task={task} />
          </div>

          {task.appraisal && (
            <div className="space-y-2">
              <h4 className="text-xs font-medium text-muted-foreground">
                Appraisal
              </h4>
              <AppraisalResult appraisal={task.appraisal} />
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-border/40 bg-brand-blue/5">
            <TaskStateBadge task={task} />
            <TaskStatusControl
              task={task}
              onStatusChange={onStatusChange}
              onEditSubmission={onEditSubmission}
              disabled={isStatusUpdating}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
