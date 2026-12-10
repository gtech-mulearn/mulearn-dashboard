"use client";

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { HASHTAG_MAX } from "@/features/intern";
import {
  CategoryInput,
  COMPLEXITY_OPTIONS,
  type TaskForm,
} from "./assign-task-dialog";

interface EditTaskDialogProps {
  editTask: { id: string; is_verified?: boolean } | null;
  form: TaskForm;
  categorySuggestions: string[];
  isPending: boolean;
  onClose: () => void;
  onFormChange: (form: TaskForm) => void;
  onSubmit: (e: React.SyntheticEvent) => void;
}

export function EditTaskDialog({
  editTask,
  form,
  categorySuggestions,
  isPending,
  onClose,
  onFormChange,
  onSubmit,
}: EditTaskDialogProps) {
  return (
    <Dialog open={!!editTask} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="w-full max-w-[calc(100%-2rem)] sm:max-w-2xl border-border/40 bg-card backdrop-blur-xl"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader className="pr-8">
          <DialogTitle className="text-xl font-semibold">Edit Task</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Update task details. Assignee changes are not supported via edit.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col min-h-0 w-full">
          <div className="space-y-5 pt-2 my-2 pr-1 max-h-[60vh] overflow-y-auto w-full min-w-0">
            {/* Title */}
            <div className="space-y-2">
              <Label className="text-xs font-medium text-muted-foreground">
                Title <span className="text-destructive">*</span>
              </Label>
              <Input
                required
                maxLength={150}
                value={form.title}
                onChange={(e) =>
                  onFormChange({ ...form, title: e.target.value })
                }
                className="h-10 bg-background/50 border-border/50 font-bold rounded-xl focus-visible:ring-brand-blue"
              />
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label className="text-xs font-medium text-muted-foreground">
                Description <span className="text-destructive">*</span>
              </Label>
              <Textarea
                required
                value={form.description}
                onChange={(e) =>
                  onFormChange({ ...form, description: e.target.value })
                }
                className="min-h-[140px] max-h-[220px] overflow-y-auto bg-background/50 border-border/50 font-medium resize-none rounded-xl focus-visible:ring-brand-blue"
              />
            </div>

            {/* Hashtag */}
            <div className="space-y-2">
              <Label
                htmlFor="edit-task-hashtag"
                className="text-xs font-medium text-muted-foreground"
              >
                Hashtag
              </Label>
              <Input
                id="edit-task-hashtag"
                maxLength={HASHTAG_MAX}
                disabled={editTask?.is_verified}
                value={form.hashtag}
                onChange={(e) =>
                  onFormChange({ ...form, hashtag: e.target.value })
                }
                className="h-10 bg-background/50 border-border/50 font-bold rounded-xl focus-visible:ring-brand-blue"
              />
              {editTask?.is_verified && (
                <p className="text-xs text-muted-foreground">
                  Revoke verification to change the hashtag.
                </p>
              )}
            </div>

            {/* Team & Category Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-medium text-muted-foreground">
                  Team
                </Label>
                <Input
                  value={form.team}
                  readOnly
                  disabled
                  className="h-10 bg-muted/40 border-border/40 font-medium text-xs cursor-not-allowed select-none rounded-xl"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-medium text-muted-foreground">
                  Category <span className="text-destructive">*</span>
                </Label>
                <CategoryInput
                  required
                  value={form.category}
                  suggestions={categorySuggestions}
                  onChange={(v) => onFormChange({ ...form, category: v })}
                />
              </div>
            </div>

            {/* Complexity & Deadline Row (karma is set on verify) */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-medium text-muted-foreground">
                  Complexity
                </Label>
                <Select
                  value={form.complexity}
                  onValueChange={(v) =>
                    onFormChange({
                      ...form,
                      complexity: v as (typeof COMPLEXITY_OPTIONS)[number],
                    })
                  }
                >
                  <SelectTrigger className="w-full h-10 bg-background/50 border-border/50 font-bold text-xs rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper" className="rounded-xl">
                    {COMPLEXITY_OPTIONS.map((c) => (
                      <SelectItem key={c} value={c} className="text-xs">
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-medium text-muted-foreground">
                  Deadline <span className="text-destructive">*</span>
                </Label>
                <Input
                  type="date"
                  required
                  value={form.deadline}
                  onChange={(e) =>
                    onFormChange({ ...form, deadline: e.target.value })
                  }
                  className="h-10 bg-background/50 border-border/50 font-bold rounded-xl"
                />
              </div>
            </div>
          </div>
          <DialogFooter className="pt-4 border-t border-border/20">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="font-bold gap-2"
            >
              {isPending ? (
                <>
                  <Spinner className="w-4 h-4" /> Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
