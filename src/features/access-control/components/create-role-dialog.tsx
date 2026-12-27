"use client";

/**
 * Create an access role (D5: new scoped roles of the existing kinds).
 *
 * 📍 src/features/access-control/components/create-role-dialog.tsx
 */

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useCreateRole } from "../hooks/use-access-mutations";
import { useCatalogue } from "../hooks/use-access-queries";
import { SCOPE_KIND_LABELS, scopeKindLabel } from "../lib/labels";
import {
  CreateRoleFormSchema,
  type CreateRoleFormValues,
} from "../schemas/access.schema";
import { ACCESS_BASE } from "./access-shell";
import { OptionSelect } from "./option-select";

const EMPTY: CreateRoleFormValues = {
  title: "",
  description: "",
  scope_kind: "none",
};

export function CreateRoleDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const create = useCreateRole();
  const { data: catalogue } = useCatalogue();
  const kinds = catalogue?.scope_kinds.length
    ? catalogue.scope_kinds
    : Object.keys(SCOPE_KIND_LABELS);

  const form = useForm<CreateRoleFormValues>({
    resolver: zodResolver(CreateRoleFormSchema),
    defaultValues: EMPTY,
  });

  useEffect(() => {
    if (open) form.reset(EMPTY);
  }, [open, form]);

  const onSubmit = (values: CreateRoleFormValues) => {
    create.mutate(
      {
        title: values.title,
        scope_kind: values.scope_kind,
        ...(values.description ? { description: values.description } : {}),
      },
      {
        onSuccess: (role) => {
          onOpenChange(false);
          router.push(`${ACCESS_BASE}/roles/${role.id}`);
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-3xl border border-border bg-card">
        <DialogHeader>
          <DialogTitle>Create role</DialogTitle>
          <DialogDescription>
            A new access role starts with no permissions. Its key comes from the
            name and never changes.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            id="create-role-form"
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
            noValidate
          >
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Content Reviewer" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={3}
                      placeholder="What this role is for"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="scope_kind"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Given at</FormLabel>
                  <OptionSelect
                    label="Given at"
                    value={field.value}
                    onChange={field.onChange}
                    options={kinds.map((kind) => ({
                      value: kind,
                      label: scopeKindLabel(kind),
                    }))}
                  />
                  <FormDescription>
                    Fixed once made: each holder gets the role at one place of
                    this kind.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
        <DialogFooter className="gap-3 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="create-role-form"
            disabled={create.isPending}
          >
            {create.isPending ? "Creating…" : "Create role"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
