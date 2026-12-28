"use client";

import { Clock, Plus, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { StepperHeader, type StepperStep } from "@/components/stepper-header";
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
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  ComplexityQuestionnaire,
  getComplexityError,
  getHashtagError,
  getHashtagPrefix,
  getISTDateString,
  HASHTAG_MAX,
  normalizeHashtag,
  suggestComplexity,
  type TComplexityValue,
  useTaskQuestionnaire,
} from "@/features/intern";

export const ACCEPTANCE_CRITERIA_MAX = 5000;

export type TaskForm = {
  title: string;
  description: string;
  category: string;
  acceptance_criteria: string;
  complexity: TComplexityValue;
  assigned_to: string;
  assigneeName: string;
  assigneeMuid: string;
  /** Display only: the server takes the team from the assignee. */
  team: string;
  teamCode: string;
  /** Create dialog: slug only, the team prefix is fixed in the UI. */
  hashtag: string;
  deadline: string;
};

interface InternOption {
  id: string;
  full_name: string;
  muid: string;
  team?: string;
  teamCode?: string;
}

const STEPS: StepperStep[] = [
  { id: "task", label: "Task", description: "Intern, title & hashtag" },
  { id: "details", label: "Details", description: "Description & deadline" },
  { id: "complexity", label: "Complexity", description: "Seven questions" },
  { id: "review", label: "Preview", description: "Confirm & create" },
];
const LAST_STEP = STEPS.length - 1;

/** Free-text category with suggestions from existing tasks. */
export function CategoryInput({
  value,
  suggestions,
  onChange,
  required,
}: {
  value: string;
  suggestions: string[];
  onChange: (value: string) => void;
  required?: boolean;
}) {
  return (
    <>
      <Input
        required={required}
        list="task-category-suggestions"
        placeholder="e.g. UI Components"
        maxLength={50}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 bg-background/50 border-border/50 font-bold text-xs rounded-xl"
      />
      <datalist id="task-category-suggestions">
        {suggestions.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
    </>
  );
}

interface AssignTaskDialogProps {
  open: boolean;
  form: TaskForm;
  assigneeQuery: string;
  isAssigneeFocused: boolean;
  isInternsLoading: boolean;
  filteredAssignees: InternOption[];
  categorySuggestions: string[];
  isPending: boolean;
  onOpenChange: (open: boolean) => void;
  onFormChange: (form: TaskForm) => void;
  onAssigneeQueryChange: (query: string) => void;
  onAssigneeFocusChange: (focused: boolean) => void;
  onAssigneeSelect: (user: InternOption) => void;
  onClearAssignee: () => void;
  onSubmit: (e: React.SyntheticEvent) => void;
}

const labelCls = "text-xs font-medium text-muted-foreground";

export function AssignTaskDialog({
  open,
  form,
  assigneeQuery,
  isAssigneeFocused,
  isInternsLoading,
  filteredAssignees,
  categorySuggestions,
  isPending,
  onOpenChange,
  onFormChange,
  onAssigneeQueryChange,
  onAssigneeFocusChange,
  onAssigneeSelect,
  onClearAssignee,
  onSubmit,
}: AssignTaskDialogProps) {
  const [step, setStep] = useState(0);
  const [invalidSteps, setInvalidSteps] = useState<Set<number>>(new Set());

  // Fresh wizard every time the dialog opens.
  useEffect(() => {
    if (open) {
      setStep(0);
      setInvalidSteps(new Set());
    }
  }, [open]);

  const prefix = getHashtagPrefix(form.teamCode);
  const fullHashtag = normalizeHashtag(prefix + form.hashtag.trim());
  const today = getISTDateString();
  const { data: questionnaire } = useTaskQuestionnaire();
  const complexity =
    form.complexity.override ??
    (questionnaire
      ? suggestComplexity(questionnaire, form.complexity.answers)?.complexity
      : undefined);

  /** Error message for one step, or null when it can be left. */
  const getStepError = (index: number): string | null => {
    if (index === 0) {
      if (!form.assigned_to) return "Select an intern.";
      if (!form.title.trim()) return "Title is required.";
      if (!form.hashtag.trim()) return "Hashtag is required.";
      return getHashtagError(fullHashtag, form.teamCode);
    }
    if (index === 1) {
      if (!form.description.trim()) return "Description is required.";
      if (!form.acceptance_criteria.trim()) {
        return "Describe what done looks like.";
      }
      if (!form.category.trim()) return "Category is required.";
      if (!form.deadline) return "Deadline is required.";
      if (form.deadline < today) return "Deadline cannot be in the past.";
    }
    if (index === 2) return getComplexityError(questionnaire, form.complexity);
    return null;
  };

  /** Validates every step before `target`; jumps there or to the first bad one. */
  const goTo = (target: number) => {
    if (target <= step) {
      setStep(target);
      return;
    }
    const bad = new Set<number>();
    let firstError: string | null = null;
    let firstBad = -1;
    for (let i = 0; i < target; i++) {
      const err = getStepError(i);
      if (err) {
        bad.add(i);
        if (firstBad === -1) {
          firstBad = i;
          firstError = err;
        }
      }
    }
    setInvalidSteps(bad);
    if (firstBad !== -1) {
      setStep(firstBad);
      toast.error(firstError);
      return;
    }
    setStep(target);
  };

  // Enter on an early step moves forward; only the Preview step submits.
  const handleFormSubmit = (e: React.SyntheticEvent) => {
    if (step < LAST_STEP) {
      e.preventDefault();
      goTo(step + 1);
      return;
    }
    onSubmit(e);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="w-full max-w-[calc(100%-2rem)] sm:max-w-2xl border-border/40 bg-card backdrop-blur-xl"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader className="pr-8">
          <DialogTitle className="text-xl font-semibold">
            Assign New Task
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Fill in the task details and assign it to an intern.
          </DialogDescription>
        </DialogHeader>

        <div className="border-b border-border px-1 pb-4">
          <StepperHeader
            steps={STEPS}
            currentStepIndex={step}
            onStepClick={goTo}
            invalidSteps={invalidSteps}
            ariaLabel="Task creation progress"
          />
        </div>

        <form
          onSubmit={handleFormSubmit}
          className="flex flex-col min-h-0 w-full"
        >
          <div className="space-y-5 pt-2 my-2 pr-1 max-h-[60vh] overflow-y-auto w-full min-w-0">
            {step === 0 && (
              <>
                {/* Assign To */}
                <div className="space-y-2">
                  <Label className={labelCls}>
                    Assign To (MUID or Name){" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  {form.assigned_to ? (
                    <div className="flex items-center justify-between p-4 bg-gradient-to-r from-brand-blue/10 to-brand-blue/5 border border-brand-blue/20 rounded-2xl shadow-sm transition-all duration-300">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-12 h-12 rounded-full bg-brand-blue/20 flex items-center justify-center text-base font-semibold text-brand-blue shrink-0 shadow-inner">
                          {form.assigneeName[0]}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-base font-bold text-foreground truncate">
                            {form.assigneeName}
                          </p>
                          <p className="text-xs font-medium text-muted-foreground truncate flex items-center gap-1.5 mt-0.5">
                            <span className="inline-block w-1.5 h-1.5 rounded-full bg-brand-blue/60" />
                            {form.assigneeMuid}
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={onClearAssignee}
                        className="text-xs font-bold text-muted-foreground hover:text-destructive hover:border-destructive/30 shrink-0 px-3.5 h-9 rounded-xl transition-all duration-200"
                      >
                        Change Intern
                      </Button>
                    </div>
                  ) : (
                    <div className="relative">
                      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/50" />
                      <Input
                        placeholder="Search intern by name or MUID..."
                        value={assigneeQuery}
                        onChange={(e) => onAssigneeQueryChange(e.target.value)}
                        onFocus={() => onAssigneeFocusChange(true)}
                        onBlur={() => {
                          setTimeout(() => onAssigneeFocusChange(false), 200);
                        }}
                        className="pl-11 h-11 bg-background/50 border-border/50 font-medium rounded-xl focus-visible:ring-brand-blue transition-all duration-200"
                      />
                      {isInternsLoading && (
                        <Spinner className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-blue" />
                      )}
                      {isAssigneeFocused && filteredAssignees.length > 0 && (
                        <div className="absolute z-50 top-full left-0 right-0 mt-1.5 bg-card/95 backdrop-blur-md border border-border/40 rounded-xl shadow-2xl overflow-hidden max-h-48 overflow-y-auto animate-in fade-in-50 slide-in-from-top-2 duration-200">
                          {filteredAssignees.map((user) => (
                            <button
                              key={user.id}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                onAssigneeSelect(user);
                              }}
                              className="w-full flex items-center gap-3 px-4 py-3 hover:bg-brand-blue/5 text-left transition-colors border-b border-border/10 last:border-0"
                            >
                              <div className="w-8 h-8 rounded-full bg-brand-blue/10 flex items-center justify-center text-xs font-semibold text-brand-blue">
                                {user.full_name[0]}
                              </div>
                              <div>
                                <p className="text-sm font-bold text-foreground">
                                  {user.full_name}
                                </p>
                                <p className="text-xs font-medium text-muted-foreground">
                                  @{user.muid}
                                </p>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Title */}
                <div className="space-y-2">
                  <Label className={labelCls}>
                    Title <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    maxLength={150}
                    placeholder="e.g. Build authentication module"
                    value={form.title}
                    onChange={(e) =>
                      onFormChange({ ...form, title: e.target.value })
                    }
                    className="h-10 bg-background/50 border-border/50 font-bold rounded-xl focus-visible:ring-brand-blue"
                  />
                </div>

                {/* Hashtag: fixed team prefix, user types the slug */}
                <div className="space-y-2">
                  <Label htmlFor="assign-task-hashtag" className={labelCls}>
                    Hashtag <span className="text-destructive">*</span>
                  </Label>
                  <div className="flex h-10 items-center rounded-xl border border-border/50 bg-background/50 focus-within:ring-2 focus-within:ring-brand-blue">
                    <span className="pl-3 font-bold text-sm text-muted-foreground select-none whitespace-nowrap">
                      {prefix}
                    </span>
                    <input
                      id="assign-task-hashtag"
                      disabled={!form.assigned_to}
                      maxLength={HASHTAG_MAX - prefix.length}
                      placeholder={
                        form.assigned_to
                          ? "login-page"
                          : "select an intern first"
                      }
                      value={form.hashtag}
                      onChange={(e) =>
                        onFormChange({ ...form, hashtag: e.target.value })
                      }
                      className="h-full min-w-0 flex-1 bg-transparent px-1 pr-3 font-bold text-sm outline-none disabled:cursor-not-allowed"
                    />
                  </div>
                </div>
              </>
            )}

            {step === 1 && (
              <>
                {/* Description */}
                <div className="space-y-2">
                  <Label className={labelCls}>
                    Description <span className="text-destructive">*</span>
                  </Label>
                  <Textarea
                    placeholder="Detailed description of what needs to be done"
                    value={form.description}
                    onChange={(e) =>
                      onFormChange({ ...form, description: e.target.value })
                    }
                    className="min-h-[140px] max-h-[220px] overflow-y-auto bg-background/50 border-border/50 font-medium resize-none rounded-xl focus-visible:ring-brand-blue"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="assign-task-criteria" className={labelCls}>
                    What does done look like?{" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  <Textarea
                    id="assign-task-criteria"
                    maxLength={ACCEPTANCE_CRITERIA_MAX}
                    placeholder="The checks this task must pass to be accepted"
                    value={form.acceptance_criteria}
                    onChange={(e) =>
                      onFormChange({
                        ...form,
                        acceptance_criteria: e.target.value,
                      })
                    }
                    className="min-h-[90px] max-h-[180px] overflow-y-auto bg-background/50 border-border/50 font-medium resize-none rounded-xl focus-visible:ring-brand-blue"
                  />
                </div>

                {/* Team & Category Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className={labelCls}>Team</Label>
                    <Input
                      value={form.team}
                      placeholder="From the selected intern"
                      readOnly
                      disabled
                      className="h-10 bg-muted/40 border-border/40 font-medium text-xs cursor-not-allowed select-none rounded-xl"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className={labelCls}>
                      Category <span className="text-destructive">*</span>
                    </Label>
                    <CategoryInput
                      value={form.category}
                      suggestions={categorySuggestions}
                      onChange={(v) => onFormChange({ ...form, category: v })}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className={labelCls}>
                    Deadline <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    type="date"
                    min={today}
                    value={form.deadline}
                    onChange={(e) =>
                      onFormChange({ ...form, deadline: e.target.value })
                    }
                    className="h-10 bg-background/50 border-border/50 font-bold rounded-xl"
                  />
                </div>
              </>
            )}

            {step === 2 && (
              <ComplexityQuestionnaire
                value={form.complexity}
                onChange={(value) =>
                  onFormChange({ ...form, complexity: value })
                }
              />
            )}

            {step === LAST_STEP && (
              <div className="space-y-4">
                <p className={labelCls}>Preview — the intern sees this card</p>
                <div className="rounded-xl border border-border/40 bg-card/30 p-4 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-base font-semibold text-foreground line-clamp-1">
                      {form.title}
                    </p>
                    <span className="flex shrink-0 items-center gap-1 font-mono text-xs font-medium text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      {new Date(form.deadline).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>
                  <p className="font-mono text-xs text-brand-blue truncate">
                    {fullHashtag}
                  </p>
                </div>
                <dl className="divide-y divide-border/20 rounded-xl border border-border/40 text-xs">
                  {(
                    [
                      [
                        "Assignee",
                        `${form.assigneeName} (${form.assigneeMuid})`,
                      ],
                      ["Team", form.team || "—"],
                      ["Category", form.category],
                      ["Complexity", complexity ?? "—"],
                      ["Deadline", form.deadline],
                      ["Description", form.description],
                      ["Done looks like", form.acceptance_criteria],
                    ] as const
                  ).map(([label, value]) => (
                    <div key={label} className="flex gap-4 px-4 py-2.5">
                      <dt className={`w-24 shrink-0 ${labelCls}`}>{label}</dt>
                      <dd className="min-w-0 whitespace-pre-wrap break-words font-semibold">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>

          <DialogFooter className="pt-4 border-t border-border/20">
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                step === 0 ? onOpenChange(false) : setStep(step - 1)
              }
              className="font-bold"
            >
              {step === 0 ? "Cancel" : "Back"}
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="font-bold gap-2"
            >
              {step < LAST_STEP ? (
                "Next"
              ) : isPending ? (
                <>
                  <Spinner className="w-4 h-4" /> Assigning...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" /> Create Task
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
