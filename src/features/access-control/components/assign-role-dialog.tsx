"use client";

/**
 * Give a role to a person, at an interest group when the role's scope needs
 * one, until a time if it should end.
 *
 * 📍 src/features/access-control/components/assign-role-dialog.tsx
 *
 * Opened from a role (the role is fixed), from a person (the person is
 * fixed) or from the overview (both are picked here).
 */

import { useState } from "react";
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
import { localInputToUtcIso } from "@/lib/datetime";
import { useAssignRole } from "../hooks/use-access-mutations";
import { useHoldsEverywhere, useRoles } from "../hooks/use-access-queries";
import { needsGroup, scopeKindLabel } from "../lib/labels";
import { canHandOut } from "../lib/role-rules";
import {
  AssignFormSchema,
  type Person,
  type Role,
} from "../schemas/access.schema";
import { FieldError } from "./access-ui";
import { OptionSelect } from "./option-select";
import { IgPicker, PersonPicker } from "./pickers";

type Errors = Partial<
  Record<"user_id" | "ig_id" | "expires_at" | "role", string>
>;

/** Roles the editor can give (see canHandOut). */
export function givableRoles(
  roles: readonly Role[],
  canManageRoles: boolean,
): Role[] {
  return roles.filter((role) => canHandOut(role, canManageRoles));
}

export function AssignRoleDialog({
  open,
  onOpenChange,
  role,
  person,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role?: Role;
  person?: Person;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-3xl border border-border bg-card">
        {/* Mounted only while open, so every opening starts empty. */}
        <AssignForm
          fixedRole={role}
          fixedPerson={person}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function AssignForm({
  fixedRole,
  fixedPerson,
  onDone,
}: {
  fixedRole?: Role;
  fixedPerson?: Person;
  onDone: () => void;
}) {
  const roles = useRoles();
  const canManageRoles = useHoldsEverywhere("role.manage");
  const assign = useAssignRole();
  const [roleId, setRoleId] = useState<string | undefined>(fixedRole?.id);
  const [person, setPerson] = useState<Person | null>(fixedPerson ?? null);
  const [igId, setIgId] = useState<string | undefined>();
  const [expiresAt, setExpiresAt] = useState("");
  const [errors, setErrors] = useState<Errors>({});

  const role =
    fixedRole ??
    (roles.data ?? []).find((candidate) => candidate.id === roleId);
  const groupNeeded = !!role && needsGroup(role.scope_kind);

  const submit = () => {
    if (!role) {
      setErrors({ role: "Pick a role." });
      return;
    }
    const parsed = AssignFormSchema.safeParse({
      user_id: person?.id ?? "",
      ig_id: groupNeeded ? igId : undefined,
      expires_at: expiresAt || undefined,
      needs_ig: groupNeeded,
    });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof Errors;
        next[field] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    const { user_id, ig_id, expires_at } = parsed.data;
    assign.mutate(
      {
        roleId: role.id,
        payload: {
          user_id,
          ...(ig_id ? { ig_id } : {}),
          ...(expires_at ? { expires_at: localInputToUtcIso(expires_at) } : {}),
        },
      },
      { onSuccess: onDone },
    );
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {fixedRole ? `Give ${fixedRole.title}` : "Give a role"}
        </DialogTitle>
        <DialogDescription>
          The role takes effect at once and is recorded in the audit log.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4">
        {!fixedRole && (
          <div className="space-y-1.5">
            <Label htmlFor="assign-role">Role</Label>
            <OptionSelect
              id="assign-role"
              label="Role"
              value={roleId}
              onChange={(value) => {
                setRoleId(value);
                setIgId(undefined);
              }}
              placeholder={roles.isLoading ? "Loading roles…" : "Choose a role"}
              options={givableRoles(roles.data ?? [], canManageRoles).map(
                (r) => ({
                  value: r.id,
                  label: `${r.title} · ${scopeKindLabel(r.scope_kind)}`,
                }),
              )}
            />
            {errors.role && <FieldError text={errors.role} />}
          </div>
        )}

        <div className="space-y-1.5">
          <Label>Person</Label>
          <PersonPicker
            value={person}
            onChange={setPerson}
            disabled={!!fixedPerson}
          />
          {errors.user_id && <FieldError text={errors.user_id} />}
        </div>

        {groupNeeded && (
          <div className="space-y-1.5">
            <Label htmlFor="assign-ig">Interest group</Label>
            <IgPicker id="assign-ig" value={igId} onChange={setIgId} />
            {errors.ig_id && <FieldError text={errors.ig_id} />}
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="assign-expires">Ends (optional)</Label>
          <Input
            id="assign-expires"
            type="datetime-local"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            aria-invalid={!!errors.expires_at}
          />
          {errors.expires_at ? (
            <FieldError text={errors.expires_at} />
          ) : (
            <p className="text-xs text-muted-foreground">
              Leave empty to give it until someone takes it back.
            </p>
          )}
        </div>
      </div>

      <DialogFooter className="gap-3 pt-2">
        <Button type="button" variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="button" onClick={submit} disabled={assign.isPending}>
          {assign.isPending ? "Giving…" : "Give role"}
        </Button>
      </DialogFooter>
    </>
  );
}
