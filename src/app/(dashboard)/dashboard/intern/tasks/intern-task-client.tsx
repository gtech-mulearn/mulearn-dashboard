"use client";

import { CheckCircle2, Clock, Search } from "lucide-react";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { StateDisplay } from "@/components/ui/state-display";
import {
  formatTaskStatus,
  InternPageHeader,
  isSubmittedStatus,
  TaskKarmaChip,
  TaskStateBadge,
  type TInternTask,
  useInternTasks,
  useUpdateTaskStatus,
} from "@/features/intern";
import { useDebounce } from "@/hooks/use-debounce";
import {
  SubmitDeliverableDialog,
  type TSubmission,
} from "./components/submit-deliverable-dialog";
import { TaskDetailDialog } from "./components/task-detail-dialog";
import {
  EDITABLE_STATUSES,
  TaskStatusControl,
} from "./components/task-status-control";

export function InternTasksPageClient() {
  const [searchText, setSearchText] = useState("");
  const debouncedSearch = useDebounce(searchText, 300);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [submission, setSubmission] = useState<TSubmission | null>(null);

  const { data: tasksResponse, isLoading } = useInternTasks({
    page,
    perPage: 20,
    search: debouncedSearch || undefined,
  });

  const updateStatusMutation = useUpdateTaskStatus();

  const tasks = tasksResponse?.data || [];
  const filteredTasks = tasks.filter((t) => {
    return statusFilter === "ALL" || t.status === statusFilter;
  });

  // Read from the list, so the open dialog follows every change.
  const selectedTask = tasks.find((t) => t.id === selectedTaskId) ?? null;

  const handleStatusChange = (
    task: TInternTask,
    status: TInternTask["status"],
  ) => {
    if (isSubmittedStatus(status)) setSubmission({ task, status });
    else updateStatusMutation.mutate({ id: task.id, status });
  };
  const handleEditSubmission = (task: TInternTask) =>
    setSubmission({ task, status: null });

  return (
    <div className="w-full space-y-6">
      <InternPageHeader
        data-tour-id="page:intern-tasks:header"
        icon={CheckCircle2}
        iconTone="bg-success/10 text-success"
        title="Task Tracker"
        description="View your assigned guild duties and update your progress."
      />

      <div
        className="flex flex-col sm:flex-row items-center gap-4 bg-card/40 backdrop-blur-md border border-border/40 p-4 rounded-2xl shadow-md"
        data-tour-id="page:intern-tasks:filters"
      >
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/50" />
          <Input
            placeholder="Search tasks..."
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
              setPage(1);
            }}
            className="pl-10 h-10 bg-background/50 border-border/50 font-medium"
          />
        </div>
        <div className="w-full sm:w-48">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full h-10 font-medium text-xs border-border/50 bg-background/50">
              <SelectValue placeholder="Filter by Status" />
            </SelectTrigger>
            <SelectContent
              position="popper"
              className="bg-card font-medium border-border/60"
            >
              <SelectItem value="ALL" className="text-xs">
                All Statuses
              </SelectItem>
              {EDITABLE_STATUSES.map((status) => (
                <SelectItem key={status} value={status} className="text-xs">
                  {formatTaskStatus(status)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <div className="flex h-[40vh] items-center justify-center">
          <Spinner className="w-8 h-8 text-primary" />
        </div>
      ) : (
        <div
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          data-tour-id="page:intern-tasks:board"
        >
          {filteredTasks.map((task) => (
            <Card
              key={task.id}
              data-slot="card"
              className="border-border/40 bg-card/30 backdrop-blur-md shadow-lg overflow-hidden flex flex-col justify-between transition-all hover:shadow-xl cursor-pointer hover:border-brand-blue/30"
              onClick={() => setSelectedTaskId(task.id)}
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <TaskStateBadge task={task} />
                  {task.deadline && (
                    <div className="flex items-center gap-1 text-xs text-muted-foreground font-mono font-medium">
                      <Clock className="w-3 h-3" />
                      {new Date(task.deadline).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })}
                    </div>
                  )}
                </div>
                <CardTitle className="text-base font-semibold text-foreground line-clamp-1">
                  {task.title}
                </CardTitle>
                {task.hashtag && (
                  <p className="text-xs font-mono text-brand-blue truncate">
                    {task.hashtag}
                  </p>
                )}
              </CardHeader>
              <CardContent className="pt-2 border-t border-border/10 mt-auto">
                {/* biome-ignore lint/a11y/useKeyWithClickEvents: stopPropagation container */}
                {/* biome-ignore lint/a11y/noStaticElementInteractions: stopPropagation container */}
                <div
                  className="flex items-center justify-between gap-2 mt-2 min-h-8"
                  onClick={(e) => e.stopPropagation()}
                >
                  {task.is_verified ? <TaskKarmaChip task={task} /> : <span />}
                  <TaskStatusControl
                    task={task}
                    onStatusChange={handleStatusChange}
                    onEditSubmission={handleEditSubmission}
                    disabled={updateStatusMutation.isPending}
                  />
                </div>
              </CardContent>
            </Card>
          ))}

          {filteredTasks.length === 0 &&
            (searchText || statusFilter !== "ALL" ? (
              <StateDisplay
                variant="no-results"
                size="sm"
                className="col-span-full"
              />
            ) : (
              <StateDisplay variant="no-tasks" className="col-span-full" />
            ))}
        </div>
      )}

      <TaskDetailDialog
        task={selectedTask}
        onClose={() => setSelectedTaskId(null)}
        onStatusChange={handleStatusChange}
        onEditSubmission={handleEditSubmission}
        isStatusUpdating={updateStatusMutation.isPending}
      />

      <SubmitDeliverableDialog
        submission={submission}
        onClose={() => setSubmission(null)}
      />
    </div>
  );
}
