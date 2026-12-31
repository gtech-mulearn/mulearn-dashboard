"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { type FieldPath, useForm } from "react-hook-form";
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
import { Textarea } from "@/components/ui/textarea";
import { useSaveCvpTask } from "../hooks";
import { getFieldErrors } from "../lib/field-errors";
import { CVP_STATUS_LABELS } from "../lib/labels";
import {
  type CvpTask,
  CvpTaskFormSchema,
  type CvpTaskFormValues,
  type CvpTaskStatus,
} from "../schemas";
import { DatePicker } from "./date-picker";

/** Statuses the API accepts from each one: a task never goes back to draft. */
const NEXT: Record<CvpTaskStatus, CvpTaskStatus[]> = {
  DRAFT: ["DRAFT", "ACTIVE"],
  ACTIVE: ["ACTIVE", "CLOSED"],
  CLOSED: ["CLOSED", "ACTIVE"],
};

const FIELDS = [
  { name: "title", label: "Title", wide: true },
  { name: "description", label: "Description", wide: true, rows: 4 },
  {
    name: "deliverables",
    label: "What campuses must hand in",
    wide: true,
    rows: 3,
  },
  { name: "start_date", label: "Start date", isDate: true },
  { name: "end_date", label: "End date", isDate: true },
] as const;

interface CvpTaskDialogProps {
  /** Set when editing. */
  task?: CvpTask;
  onClose: () => void;
}

/** Mounted only while open, so the form always starts from `task`. */
export function CvpTaskDialog({ task, onClose }: CvpTaskDialogProps) {
  const save = useSaveCvpTask(task?.id);
  const form = useForm<CvpTaskFormValues>({
    resolver: zodResolver(CvpTaskFormSchema),
    defaultValues: {
      title: task?.title ?? "",
      description: task?.description ?? "",
      deliverables: task?.deliverables ?? "",
      start_date: task?.start_date ?? "",
      end_date: task?.end_date ?? "",
      status: task?.status ?? "DRAFT",
    },
  });

  const startDate = form.watch("start_date");

  const onSubmit = form.handleSubmit((values) =>
    save.mutate(values, {
      onSuccess: onClose,
      onError: (error) => {
        for (const { path, message } of getFieldErrors(error)) {
          // The helper files dates under "details.", as submissions have them.
          const name = path.replace(/^details\./, "");
          form.setError(name as FieldPath<CvpTaskFormValues>, { message });
        }
      },
    }),
  );

  return (
    <Dialog open onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{task ? "Edit task" : "New volunteer task"}</DialogTitle>
          <DialogDescription>
            An active task is open to every campus between its dates.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={onSubmit}
            className="grid items-start gap-4 sm:grid-cols-2"
            noValidate
          >
            {FIELDS.map((f) => (
              <FormField
                key={f.name}
                control={form.control}
                name={f.name}
                render={({ field }) => (
                  <FormItem
                    className={"wide" in f ? "sm:col-span-2" : undefined}
                  >
                    <FormLabel>{f.label}</FormLabel>
                    <FormControl>
                      {"rows" in f ? (
                        <Textarea rows={f.rows} {...field} />
                      ) : "isDate" in f ? (
                        <DatePicker
                          label={f.label}
                          value={field.value}
                          onChange={field.onChange}
                          min={f.name === "end_date" ? startDate : undefined}
                        />
                      ) : (
                        <Input {...field} />
                      )}
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ))}
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Status</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {NEXT[task?.status ?? "DRAFT"].map((status) => (
                        <SelectItem key={status} value={status}>
                          {CVP_STATUS_LABELS[status]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter className="gap-2 sm:col-span-2">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={save.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={save.isPending}>
                {save.isPending ? "Saving…" : task ? "Save" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
