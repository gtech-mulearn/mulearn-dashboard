"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Hash, Loader2, MessageSquareWarning } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { Controller, type Resolver, useForm } from "react-hook-form";
import type { z } from "zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { MarkdownEditor } from "@/components/ui/markdown-editor";
import { MultiSelect } from "@/components/ui/multi-select";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { extractApiFieldErrors } from "../../api/ig-tasks.api";
import {
  useCreateIgTask,
  useIgTaskDetail,
  useIgTaskReferences,
  useUpdateIgTask,
} from "../../hooks/use-ig-tasks";
import {
  IgTaskFormSchema,
  type IgTaskFormValues,
  type IgTaskItem,
  toIgTaskPayload,
} from "../../schemas/ig-tasks.schema";

const FIELD_NAMES = new Set<keyof IgTaskFormValues>([
  "title",
  "hashtag",
  "ig",
  "type",
  "karma",
  "description",
  "level",
  "channel",
  "discord_link",
  "skill_ids",
]);

interface IgTaskFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task?: IgTaskItem | null;
  defaultIgId?: string;
}

function getPreselectedIg(
  leadIgs: { id: string }[],
  defaultIgId?: string,
): string {
  if (defaultIgId && leadIgs.some((ig) => ig.id === defaultIgId)) {
    return defaultIgId;
  }
  return leadIgs.length === 1 ? leadIgs[0].id : "";
}

function resolveRefId(
  items: { id: string; name?: string; title?: string }[],
  value?: string | null,
): string | null {
  if (!value) return null;
  const match = items.find(
    (item) => item.id === value || item.name === value || item.title === value,
  );
  return match?.id ?? null;
}

export function IgTaskFormDialog({
  open,
  onOpenChange,
  task,
  defaultIgId,
}: IgTaskFormDialogProps) {
  const isEdit = Boolean(task);
  const { data: refs, isLoading: refsLoading } = useIgTaskReferences({
    enabled: open,
  });
  const { data: detailData, isLoading: detailLoading } = useIgTaskDetail(
    open && task?.id ? task.id : null,
    { enabled: open && Boolean(task?.id) },
  );

  const activeTask = detailData ?? task ?? null;
  const leadIgs = useMemo(() => refs?.igs ?? [], [refs?.igs]);
  const noIgs = !refsLoading && leadIgs.length === 0;
  const initializedKeyRef = useRef<string | null>(null);
  const igPreselectedRef = useRef(false);

  const { mutateAsync: create, isPending: isCreating } = useCreateIgTask();
  const { mutateAsync: update, isPending: isUpdating } = useUpdateIgTask();
  const isPending = isCreating || isUpdating;

  const form = useForm<
    z.input<typeof IgTaskFormSchema>,
    unknown,
    IgTaskFormValues
  >({
    resolver: zodResolver(IgTaskFormSchema) as Resolver<
      z.input<typeof IgTaskFormSchema>,
      unknown,
      IgTaskFormValues
    >,
    defaultValues: {
      title: "",
      hashtag: "#",
      ig: defaultIgId ?? "",
      type: "",
      karma: 100,
      description: "",
      level: null,
      channel: null,
      discord_link: "",
      skill_ids: [],
    },
  });

  const {
    register,
    handleSubmit,
    control,
    reset,
    setError,
    setValue,
    getValues,
    formState: { errors, dirtyFields },
  } = form;

  // Populate form at most once per open session so reference refreshes or
  // background task-detail refetches never wipe out unsaved edits.
  useEffect(() => {
    if (!open) {
      initializedKeyRef.current = null;
      igPreselectedRef.current = false;
      return;
    }

    if (!isEdit) {
      if (initializedKeyRef.current === "create") return;
      initializedKeyRef.current = "create";

      const preselectedIg = getPreselectedIg(leadIgs, defaultIgId);

      if (preselectedIg) {
        igPreselectedRef.current = true;
      }

      reset({
        title: "",
        hashtag: "#",
        ig: preselectedIg,
        type: "",
        karma: 100,
        description: "",
        level: null,
        channel: null,
        discord_link: "",
        skill_ids: [],
      });
      return;
    }

    // Wait for both task detail and reference lists before hydrating edit mode
    // so display names resolve to UUIDs on the single initial reset.
    if (detailLoading || refsLoading || !activeTask) return;

    const editKey = `edit:${activeTask.id}`;
    if (initializedKeyRef.current === editKey) return;
    initializedKeyRef.current = editKey;

    const resolvedIg =
      activeTask.ig_id ?? resolveRefId(leadIgs, activeTask.ig) ?? "";
    const resolvedType = resolveRefId(refs?.types ?? [], activeTask.type) ?? "";
    const resolvedLevel = resolveRefId(refs?.levels ?? [], activeTask.level);
    const resolvedChannel = resolveRefId(
      refs?.channels ?? [],
      activeTask.channel,
    );

    reset({
      title: activeTask.title ?? "",
      hashtag: activeTask.hashtag?.startsWith("#")
        ? activeTask.hashtag
        : `#${activeTask.hashtag ?? ""}`,
      ig: resolvedIg,
      type: resolvedType,
      karma: activeTask.karma ?? 100,
      description: activeTask.description ?? "",
      level: resolvedLevel,
      channel: resolvedChannel,
      discord_link: activeTask.discord_link ?? "",
      skill_ids: (activeTask.skills ?? []).map((s) => s.id),
    });
  }, [
    open,
    isEdit,
    activeTask,
    detailLoading,
    refsLoading,
    defaultIgId,
    leadIgs,
    refs,
    reset,
  ]);

  // In create mode, preselect the IG once refs finish loading without
  // resetting other fields the user may already have edited.
  useEffect(() => {
    if (!open || isEdit || refsLoading || igPreselectedRef.current) return;
    if (dirtyFields.ig || getValues("ig")) {
      igPreselectedRef.current = true;
      return;
    }

    const preselectedIg = getPreselectedIg(leadIgs, defaultIgId);

    if (preselectedIg) {
      igPreselectedRef.current = true;
      setValue("ig", preselectedIg, { shouldDirty: false });
    }
  }, [
    open,
    isEdit,
    refsLoading,
    defaultIgId,
    leadIgs,
    dirtyFields.ig,
    getValues,
    setValue,
  ]);

  const skillOptions = (refs?.skills ?? []).map((s) => ({
    value: s.id,
    label: s.name || s.title || s.id,
  }));

  async function onSubmit(values: IgTaskFormValues) {
    const payload = toIgTaskPayload(values);
    try {
      if (isEdit && activeTask) {
        // Send only fields the user actually edited so failed/empty reference
        // dropdowns (e.g. levels or channels returning []) never wipe saved
        // values by sending null on PATCH.
        const patch: Partial<typeof payload> = {};
        for (const key of FIELD_NAMES) {
          const dirty = dirtyFields[key];
          const isFieldDirty = Array.isArray(dirty)
            ? dirty.some(Boolean)
            : Boolean(dirty);
          if (isFieldDirty) {
            (patch as Record<string, unknown>)[key] = payload[key];
          }
        }
        await update({ taskId: activeTask.id, data: patch });
      } else {
        await create(payload);
      }
      onOpenChange(false);
    } catch (error) {
      const fieldErrors = extractApiFieldErrors(error);
      for (const [key, message] of Object.entries(fieldErrors)) {
        if (FIELD_NAMES.has(key as keyof IgTaskFormValues)) {
          setError(key as keyof IgTaskFormValues, {
            type: "server",
            message,
          });
        }
      }
    }
  }

  const showResubmitWarning =
    isEdit &&
    activeTask &&
    (activeTask.approval_status === "approved" ||
      activeTask.approval_status === "pending");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-card text-foreground border border-border">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit & Resubmit Task" : "Create IG Task"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Updating this task sends it back to the verification queue as pending."
              : "New tasks start inactive and pending until approved by your IG Cluster Lead or an Admin."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {noIgs && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>No assigned Interest Groups</AlertTitle>
              <AlertDescription>
                You must hold an active IG Lead role for at least one Interest
                Group to create or edit tasks.
              </AlertDescription>
            </Alert>
          )}

          {isEdit && activeTask?.rejection_reason && (
            <Alert className="border-warning/40 bg-warning/10 text-foreground">
              <MessageSquareWarning className="h-4 w-4 text-warning" />
              <AlertTitle className="text-warning">
                Reviewer Feedback
                {activeTask.reviewed_by ? ` — ${activeTask.reviewed_by}` : ""}
              </AlertTitle>
              <AlertDescription className="whitespace-pre-wrap text-foreground">
                {activeTask.rejection_reason}
              </AlertDescription>
            </Alert>
          )}

          {showResubmitWarning && activeTask.approval_status === "approved" && (
            <Alert className="border-warning/40 bg-warning/10 text-foreground">
              <AlertCircle className="h-4 w-4 text-warning" />
              <AlertTitle>This task is currently live</AlertTitle>
              <AlertDescription>
                Saving changes will deactivate this task and move it back to{" "}
                <strong>Pending</strong> until re-verified.
              </AlertDescription>
            </Alert>
          )}

          {isEdit && (detailLoading || refsLoading) ? (
            <div className="flex items-center justify-center py-8 text-sm text-muted-foreground gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading task details…
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ig-task-title">Title *</Label>
                  <Input
                    id="ig-task-title"
                    maxLength={75}
                    placeholder="e.g. Build a REST API with Django"
                    {...register("title")}
                  />
                  {errors.title && (
                    <p className="text-xs text-destructive">
                      {errors.title.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ig-task-hashtag">Hashtag *</Label>
                  <div className="relative">
                    <Hash className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="ig-task-hashtag"
                      maxLength={75}
                      className="pl-9"
                      placeholder="webdev-rest-api"
                      {...register("hashtag")}
                    />
                  </div>
                  {errors.hashtag && (
                    <p className="text-xs text-destructive">
                      {errors.hashtag.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ig-task-ig">Interest Group *</Label>
                  <Controller
                    name="ig"
                    control={control}
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={refsLoading || noIgs}
                      >
                        <SelectTrigger id="ig-task-ig">
                          <SelectValue
                            placeholder={
                              refsLoading ? "Loading IGs…" : "Select IG"
                            }
                          />
                        </SelectTrigger>
                        <SelectContent>
                          {leadIgs.map((ig) => (
                            <SelectItem key={ig.id} value={ig.id}>
                              {ig.name} ({ig.code})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errors.ig && (
                    <p className="text-xs text-destructive">
                      {errors.ig.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ig-task-type">Task Type *</Label>
                  <Controller
                    name="type"
                    control={control}
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={refsLoading}
                      >
                        <SelectTrigger id="ig-task-type">
                          <SelectValue
                            placeholder={
                              refsLoading ? "Loading types…" : "Select type"
                            }
                          />
                        </SelectTrigger>
                        <SelectContent>
                          {(refs?.types ?? []).map((t) => (
                            <SelectItem key={t.id} value={t.id}>
                              {t.title || t.name || t.id}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errors.type && (
                    <p className="text-xs text-destructive">
                      {errors.type.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ig-task-karma">Karma *</Label>
                  <Input
                    id="ig-task-karma"
                    type="number"
                    min={1}
                    placeholder="100"
                    {...register("karma")}
                  />
                  {errors.karma && (
                    <p className="text-xs text-destructive">
                      {errors.karma.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ig-task-level">Level</Label>
                  <Controller
                    name="level"
                    control={control}
                    render={({ field }) => (
                      <Select
                        value={field.value || "none"}
                        onValueChange={(val) =>
                          field.onChange(val === "none" ? null : val)
                        }
                        disabled={refsLoading}
                      >
                        <SelectTrigger id="ig-task-level">
                          <SelectValue placeholder="Select level" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">None</SelectItem>
                          {(refs?.levels ?? []).map((lvl) => (
                            <SelectItem key={lvl.id} value={lvl.id}>
                              {lvl.name || lvl.title || lvl.id}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ig-task-channel">Channel</Label>
                  <Controller
                    name="channel"
                    control={control}
                    render={({ field }) => (
                      <Select
                        value={field.value || "none"}
                        onValueChange={(val) =>
                          field.onChange(val === "none" ? null : val)
                        }
                        disabled={refsLoading}
                      >
                        <SelectTrigger id="ig-task-channel">
                          <SelectValue placeholder="Select channel" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">None</SelectItem>
                          {(refs?.channels ?? []).map((ch) => (
                            <SelectItem key={ch.id} value={ch.id}>
                              {ch.name || ch.title || ch.id}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ig-task-discord">
                    Discord Link (optional)
                  </Label>
                  <Input
                    id="ig-task-discord"
                    maxLength={200}
                    placeholder="https://discord.com/channels/..."
                    {...register("discord_link")}
                  />
                  {errors.discord_link && (
                    <p className="text-xs text-destructive">
                      {errors.discord_link.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label>Skills (optional)</Label>
                  <Controller
                    name="skill_ids"
                    control={control}
                    render={({ field }) => (
                      <MultiSelect
                        options={skillOptions}
                        value={field.value ?? []}
                        onChange={field.onChange}
                        placeholder={
                          refsLoading ? "Loading skills…" : "Select skills"
                        }
                      />
                    )}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Description & Submission Instructions</Label>
                <Controller
                  name="description"
                  control={control}
                  render={({ field }) => (
                    <MarkdownEditor
                      value={field.value || ""}
                      onChange={field.onChange}
                      placeholder="Describe the task requirements, submission steps, and verification criteria…"
                    />
                  )}
                />
                {errors.description && (
                  <p className="text-xs text-destructive">
                    {errors.description.message}
                  </p>
                )}
              </div>

              <p className="text-xs text-muted-foreground rounded-md border border-dashed border-border bg-muted/20 p-2.5">
                Usage count, variable karma, and bonus karma settings are
                managed by platform Admins during approval.
              </p>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                isPending || noIgs || (isEdit && (detailLoading || refsLoading))
              }
            >
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isPending
                ? isEdit
                  ? "Resubmitting…"
                  : "Submitting…"
                : isEdit
                  ? "Update & Resubmit"
                  : "Submit for Verification"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
