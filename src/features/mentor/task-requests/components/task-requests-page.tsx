"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Edit2,
  Hash,
  Loader2,
  Plus,
  Trash2,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { type Resolver, useForm } from "react-hook-form";
import Table from "@/components/dashboard/table/Table";
import THead from "@/components/dashboard/table/Thead";
import { TaskDetailDialog } from "@/components/task-detail-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StateDisplay } from "@/components/ui/state-display";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  useCreateMentorTask,
  useDeleteMentorTask,
  useMentorTasks,
  useTaskIgDropdown,
  useTaskTypes,
  useUpdateMentorTask,
} from "@/features/mentor/tasks/hooks/use-mentor-tasks";
import type {
  MentorTask,
  MentorTaskFormValues,
} from "@/features/mentor/tasks/schemas";
import { MentorTaskFormSchema } from "@/features/mentor/tasks/schemas";
import { useTaskLevels } from "@/features/tasks";

// ─── Status Config ─────────────────────────────────────────────────────────────
const STATUS_CONFIG: Record<
  string,
  {
    label: string;
    variant: "default" | "secondary" | "destructive" | "outline";
    icon: React.ComponentType<{ className?: string }>;
    className: string;
  }
> = {
  pending: {
    label: "Pending",
    variant: "secondary",
    icon: Clock,
    className: "text-amber-600",
  },
  approved: {
    label: "Approved",
    variant: "default",
    icon: CheckCircle2,
    className: "text-emerald-700",
  },
  rejected: {
    label: "Rejected",
    variant: "destructive",
    icon: XCircle,
    className: "text-red-600",
  },
};

const EMPTY_ARRAY: never[] = [];

// ─── Task Form Dialog (Create + Edit) ─────────────────────────────────────────
function TaskFormDialog({
  open,
  onOpenChange,
  task,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  task?: MentorTask | null;
}) {
  const isEdit = !!task;
  const { data: myIgs = EMPTY_ARRAY, isLoading: igsLoading } =
    useTaskIgDropdown();
  // A task must be attached to an IG the mentor is assigned to. When the mentor
  // has no assigned IGs the form can never be submitted, so we gate it with a
  // clear message instead of presenting an empty, un-submittable dropdown.
  const noIgs = !igsLoading && myIgs.length === 0;
  const { data: taskTypes = EMPTY_ARRAY, isLoading: taskTypesLoading } =
    useTaskTypes();
  const { data: levels = EMPTY_ARRAY, isLoading: levelsLoading } =
    useTaskLevels();
  const { mutate: create, isPending: isCreating } = useCreateMentorTask();
  const { mutate: update, isPending: isUpdating } = useUpdateMentorTask(
    task?.id ?? "",
  );
  const isPending = isCreating || isUpdating;

  const form = useForm<MentorTaskFormValues>({
    resolver: zodResolver(
      MentorTaskFormSchema,
    ) as Resolver<MentorTaskFormValues>,
    defaultValues: {
      hashtag: "",
      title: "",
      karma: 100,
      usage_count: 1,
      description: "",
      type: "",
      level: "",
      ig: "",
      skill_ids: [],
    },
  });

  // Reset form when opening in create mode
  useEffect(() => {
    if (open && !task) {
      form.reset({
        hashtag: "",
        title: "",
        karma: 100,
        usage_count: 1,
        description: "",
        type: "",
        level: "",
        ig: "",
        skill_ids: [],
      });
    }
  }, [open, task, form]);

  // Populate form when editing
  useEffect(() => {
    if (task && open) {
      // The API list response stores type/ig/level as display names (e.g. "IGL4",
      // "Web Development", "lvl3"). The dropdowns bind to UUIDs, so we must resolve
      // each name to its ID before resetting the form.
      const resolvedIg =
        myIgs.find((ig) => ig.name === task.ig || ig.id === task.ig)?.id ??
        task.ig ??
        "";
      const resolvedType =
        taskTypes.find((t) => t.title === task.type || t.id === task.type)
          ?.id ??
        task.type ??
        "";
      const resolvedLevel =
        levels.find((lvl) => lvl.name === task.level || lvl.id === task.level)
          ?.id ??
        task.level ??
        "";

      form.reset({
        hashtag: task.hashtag?.replace(/^#/, "") ?? "",
        title: task.title ?? "",
        karma: task.karma ?? 100,
        usage_count: task.usage_count ?? 1,
        description: task.description ?? "",
        type: resolvedType,
        level: resolvedLevel,
        ig: resolvedIg,
        skill_ids: [],
      });
    }
  }, [task, open, form, myIgs, taskTypes, levels]);

  function onSubmit(values: MentorTaskFormValues) {
    const payload = {
      ...values,
      hashtag: values.hashtag.startsWith("#")
        ? values.hashtag
        : `#${values.hashtag}`,
    };

    if (isEdit) {
      update(payload, {
        onSuccess: () => {
          onOpenChange(false);
        },
      });
    } else {
      create(payload, {
        onSuccess: () => {
          form.reset();
          onOpenChange(false);
        },
      });
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Task" : "Submit New Task"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Saving sends this task back for admin approval and takes it offline until re-approved."
              : "Submit a new task for admin review and approval."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* No assigned IGs — gate the form rather than show an empty dropdown */}
            {noIgs && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  You must be assigned to an Interest Group before submitting
                  tasks. Contact your admin to get assigned.
                </p>
              </div>
            )}

            {/* Title */}
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Task Title</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Design a PR Campaign" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Hashtag */}
            <FormField
              control={form.control}
              name="hashtag"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Hashtag</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Hash className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        className="pl-9"
                        placeholder="pr-campaign-design"
                        {...field}
                        onChange={(e) => {
                          let val = e.target.value;
                          if (val.startsWith("#")) val = val.slice(1);
                          field.onChange(val);
                        }}
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* IG + Karma row */}
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="ig"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Interest Group</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select IG" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {myIgs.map((ig) => (
                          <SelectItem key={ig.id} value={ig.id}>
                            {ig.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="karma"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Karma Points</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={1}
                        className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        {...field}
                        onChange={(e) =>
                          field.onChange(
                            e.target.value === "" ? "" : Number(e.target.value),
                          )
                        }
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Type + Level row */}
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Task Type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger disabled={taskTypesLoading}>
                          <SelectValue
                            placeholder={
                              taskTypesLoading ? "Loading..." : "Select type"
                            }
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {taskTypes.map((t) => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="level"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Level</FormLabel>
                    <Select
                      value={field.value || "none"}
                      onValueChange={(val) =>
                        field.onChange(val === "none" ? "" : val)
                      }
                    >
                      <FormControl>
                        <SelectTrigger disabled={levelsLoading}>
                          <SelectValue
                            placeholder={
                              levelsLoading ? "Loading..." : "Select level"
                            }
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="none">None</SelectItem>
                        {levels.map((lvl) => (
                          <SelectItem key={lvl.id} value={lvl.id}>
                            {lvl.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Usage Count */}
            <FormField
              control={form.control}
              name="usage_count"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Usage Count</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={1}
                      {...field}
                      onChange={(e) =>
                        field.onChange(
                          e.target.value === "" ? "" : Number(e.target.value),
                        )
                      }
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Description */}
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={3}
                      placeholder="Describe what the mentee should do..."
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending || noIgs}>
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isPending
                  ? isEdit
                    ? "Updating..."
                    : "Submitting..."
                  : isEdit
                    ? "Update & Re-submit"
                    : "Submit Task"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Delete Confirmation Dialog ───────────────────────────────────────────────
function DeleteConfirmDialog({
  task,
  open,
  onOpenChange,
}: {
  task: MentorTask | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { mutate: deleteTask, isPending } = useDeleteMentorTask();

  function onConfirm() {
    if (!task) return;
    deleteTask(task.id, {
      onSuccess: () => onOpenChange(false),
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertCircle className="h-5 w-5" />
            Delete Task
          </DialogTitle>
          <DialogDescription>
            Are you sure you want to permanently delete{" "}
            <strong>&ldquo;{task?.title}&rdquo;</strong>? This action cannot be
            undone. Only pending tasks can be deleted.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={isPending}
          >
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isPending ? "Deleting..." : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Status Badge ─────────────────────────────────────────────────────────────
function TaskStatusBadge({ status }: { status: string }) {
  const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending;
  const Icon = config.icon;
  return (
    <span
      className={`flex items-center gap-1.5 text-xs font-medium ${config.className}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {config.label}
    </span>
  );
}

// ─── Tasks Table ──────────────────────────────────────────────────────────────
const TASK_COLUMNS = [
  { column: "title", Label: "Task", isSortable: false },
  { column: "ig", Label: "IG", isSortable: false },
  { column: "karma", Label: "Karma", isSortable: false },
  { column: "status", Label: "Status", isSortable: false },
  { column: "submitted", Label: "Submitted", isSortable: false },
];

function TasksTable({
  tasks,
  isLoading,
  onEdit,
  onDelete,
  onView,
}: {
  tasks: MentorTask[] | undefined;
  isLoading: boolean;
  onEdit: (t: MentorTask) => void;
  onDelete: (t: MentorTask) => void;
  onView: (t: MentorTask) => void;
}) {
  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  if (!tasks || tasks.length === 0) {
    return (
      <StateDisplay
        variant="no-tasks"
        size="sm"
        className="rounded-lg border border-dashed"
        title="No task requests found"
        description="There are currently no task requests in this status category."
      />
    );
  }

  return (
    <Table
      rows={tasks.map((t) => ({ id: t.id }))}
      page={1}
      perPage={tasks.length}
      columnOrder={TASK_COLUMNS}
      id={["id"]}
      onRowClick={(row) => {
        const task = tasks.find((t) => t.id === row.id);
        if (task) onView(task);
      }}
      customCellRender={(column, row) => {
        const task = tasks.find((t) => t.id === row.id);
        if (!task) return null;
        if (column === "title") {
          return (
            <div className="flex flex-col gap-0.5 font-medium">
              <span>{task.title}</span>
              {task.hashtag && (
                <span className="text-xs font-normal text-muted-foreground">
                  {task.hashtag.startsWith("#")
                    ? task.hashtag
                    : `#${task.hashtag}`}
                </span>
              )}
            </div>
          );
        }
        if (column === "ig") {
          return (
            <span className="text-sm text-muted-foreground">
              {task.ig ?? "—"}
            </span>
          );
        }
        if (column === "karma") {
          return (
            <span className="font-mono text-sm font-medium">
              {task.karma} pts
            </span>
          );
        }
        if (column === "status") {
          return (
            <div className="flex flex-col gap-1">
              <TaskStatusBadge status={task.approval_status} />
              {task.approval_status === "rejected" && task.rejection_reason && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <p className="max-w-[140px] cursor-help truncate text-xs text-destructive">
                      {task.rejection_reason}
                    </p>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs">
                    <p className="text-xs">{task.rejection_reason}</p>
                  </TooltipContent>
                </Tooltip>
              )}
            </div>
          );
        }
        if (column === "submitted") {
          return (
            <span className="text-sm text-muted-foreground">
              {task.requested_at
                ? new Date(task.requested_at).toLocaleDateString()
                : task.created_at
                  ? new Date(task.created_at).toLocaleDateString()
                  : "—"}
            </span>
          );
        }
        return null;
      }}
      customActionRender={(row) => {
        const task = tasks.find((t) => t.id === row.id);
        if (!task) return null;
        return (
          <div className="flex items-center justify-end gap-1">
            {/* Edit — available for pending and rejected tasks */}
            {(task.approval_status === "pending" ||
              task.approval_status === "rejected") && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-foreground"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit(task);
                    }}
                  >
                    <Edit2 className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Edit</TooltipContent>
              </Tooltip>
            )}

            {/* Delete — only for pending tasks */}
            {task.approval_status === "pending" && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:bg-destructive/10"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(task);
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Delete</TooltipContent>
              </Tooltip>
            )}
          </div>
        );
      }}
    >
      <THead columnOrder={TASK_COLUMNS} onIconClick={() => {}} action />
      {null}
    </Table>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
export function TaskRequestsPage() {
  const [createOpen, setCreateOpen] = useState(false);
  const [editTask, setEditTask] = useState<MentorTask | null>(null);
  const [deleteTask, setDeleteTask] = useState<MentorTask | null>(null);
  const [viewTask, setViewTask] = useState<MentorTask | null>(null);

  const { data: allResult, isLoading: allLoading } = useMentorTasks({});
  const { data: pendingResult, isLoading: pendingLoading } = useMentorTasks({
    approval_status: "pending",
  });
  const { data: approvedResult, isLoading: approvedLoading } = useMentorTasks({
    approval_status: "approved",
  });
  const { data: rejectedResult, isLoading: rejectedLoading } = useMentorTasks({
    approval_status: "rejected",
  });

  const pendingCount = pendingResult?.data?.length ?? 0;

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">My Tasks</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Submit and track tasks you've requested for admin approval.
            </p>
          </div>
          <Button
            onClick={() => setCreateOpen(true)}
            data-tour-id="page:mentor-task-requests:submit"
          >
            <Plus className="mr-2 h-4 w-4" />
            Submit Task
          </Button>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="all">
          <TabsList data-tour-id="page:mentor-task-requests:tabs">
            <TabsTrigger value="all">All Tasks</TabsTrigger>
            <TabsTrigger value="pending">
              Pending
              {pendingCount > 0 && (
                <Badge variant="secondary" className="ml-2">
                  {pendingCount}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="approved">Approved</TabsTrigger>
            <TabsTrigger value="rejected">Rejected</TabsTrigger>
          </TabsList>

          <TabsContent
            value="all"
            className="mt-4"
            data-tour-id="page:mentor-task-requests:all-tasks"
          >
            <TasksTable
              tasks={allResult?.data}
              isLoading={allLoading}
              onEdit={setEditTask}
              onDelete={setDeleteTask}
              onView={setViewTask}
            />
          </TabsContent>

          <TabsContent value="pending" className="mt-4">
            <TasksTable
              tasks={pendingResult?.data}
              isLoading={pendingLoading}
              onEdit={setEditTask}
              onDelete={setDeleteTask}
              onView={setViewTask}
            />
          </TabsContent>

          <TabsContent value="approved" className="mt-4">
            <TasksTable
              tasks={approvedResult?.data}
              isLoading={approvedLoading}
              onEdit={setEditTask}
              onDelete={setDeleteTask}
              onView={setViewTask}
            />
          </TabsContent>

          <TabsContent value="rejected" className="mt-4">
            <TasksTable
              tasks={rejectedResult?.data}
              isLoading={rejectedLoading}
              onEdit={setEditTask}
              onDelete={setDeleteTask}
              onView={setViewTask}
            />
          </TabsContent>
        </Tabs>

        {/* Detail Dialog (parity with company task section) */}
        <TaskDetailDialog
          open={!!viewTask}
          onClose={() => setViewTask(null)}
          task={viewTask ?? undefined}
        />

        {/* Create Dialog */}
        <TaskFormDialog open={createOpen} onOpenChange={setCreateOpen} />

        {/* Edit Dialog */}
        <TaskFormDialog
          open={!!editTask}
          onOpenChange={(v) => !v && setEditTask(null)}
          task={editTask}
        />

        {/* Delete Confirm Dialog */}
        <DeleteConfirmDialog
          task={deleteTask}
          open={!!deleteTask}
          onOpenChange={(v) => !v && setDeleteTask(null)}
        />
      </div>
    </TooltipProvider>
  );
}
