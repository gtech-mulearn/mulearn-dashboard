"use client";

/**
 * A role's name and description, and deleting it.
 *
 * 📍 src/features/access-control/components/role-settings-tab.tsx
 *
 * System roles are locked: no rename, no delete (rule 3). A role with
 * holders cannot be deleted; take it back from everyone first.
 */

import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useDeleteRole, useUpdateRole } from "../hooks/use-access-mutations";
import {
  type Role,
  RoleFormSchema,
  type RoleFormValues,
} from "../schemas/access.schema";
import { ACCESS_BASE } from "./access-shell";
import { ScopeKindPill, SectionCard } from "./access-ui";

/** Why a role cannot be deleted, or null when it can. */
export function deleteBlocker(role: Role, canEdit: boolean): string | null {
  if (!canEdit) return "Deleting a role needs access.edit.";
  if (role.locked)
    return "System roles can't be deleted: boards, ranks or the bot depend on them.";
  if (role.holders > 0)
    return `${role.holders} ${
      role.holders === 1 ? "person holds" : "people hold"
    } this role. Take it back from everyone first.`;
  return null;
}

export function RoleSettingsTab({
  role,
  canEdit,
}: {
  role: Role;
  canEdit: boolean;
}) {
  const router = useRouter();
  const update = useUpdateRole(role.id);
  const remove = useDeleteRole();
  const [confirming, setConfirming] = useState(false);
  const renamable = canEdit && !role.locked && !role.read_only;
  const blocker = deleteBlocker(role, canEdit);

  const form = useForm<RoleFormValues>({
    resolver: zodResolver(RoleFormSchema),
    values: { title: role.title, description: role.description ?? "" },
  });

  const onSubmit = (values: RoleFormValues) =>
    update.mutate({ title: values.title, description: values.description });

  return (
    <div className="space-y-4">
      <SectionCard>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4 p-4"
            noValidate
          >
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input {...field} disabled={!renamable} />
                    </FormControl>
                    <FormDescription>
                      Renaming changes no access: code, boards and the bot read
                      the key.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="space-y-2">
                <Label htmlFor="role-key">Key</Label>
                <Input
                  id="role-key"
                  value={role.key ?? ""}
                  readOnly
                  disabled
                  className="font-mono"
                />
                <p className="text-sm text-muted-foreground">
                  Set when the role is made. It never changes.
                </p>
              </div>
            </div>
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} disabled={!renamable} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="space-y-1">
              <p className="text-sm font-medium">Given at</p>
              <ScopeKindPill kind={role.scope_kind} />
              <p className="text-xs text-muted-foreground">
                Fixed: people already hold this role at places of this kind.
              </p>
            </div>
            {renamable ? (
              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={update.isPending || !form.formState.isDirty}
                >
                  {update.isPending ? "Saving…" : "Save changes"}
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {role.locked || role.read_only
                  ? "System roles keep their name."
                  : "Changing a role needs access.edit."}
              </p>
            )}
          </form>
        </Form>
      </SectionCard>

      <SectionCard title="Delete role">
        <div className="space-y-3 p-4">
          <p className="text-sm text-muted-foreground">
            {blocker ??
              "Deleting removes the role and its grants. It is recorded in the audit log."}
          </p>
          <Button
            variant="destructive"
            disabled={!!blocker}
            onClick={() => setConfirming(true)}
          >
            <Trash2 className="size-4" aria-hidden /> Delete {role.title}
          </Button>
        </div>
      </SectionCard>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Delete ${role.title}?`}
        description="The role and its grants go. Nobody holds it, so nobody loses access."
        confirmLabel="Delete"
        isPending={remove.isPending}
        onConfirm={() =>
          remove.mutate(role.id, {
            onSuccess: () => router.push(`${ACCESS_BASE}/roles`),
            onSettled: () => setConfirming(false),
          })
        }
      />
    </div>
  );
}
