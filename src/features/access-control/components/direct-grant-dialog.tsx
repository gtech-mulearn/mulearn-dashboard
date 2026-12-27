"use client";

/**
 * Give one permission straight to a person (D6): always with a reason,
 * optionally until a time.
 *
 * 📍 src/features/access-control/components/direct-grant-dialog.tsx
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
import { Textarea } from "@/components/ui/textarea";
import { localInputToUtcIso } from "@/lib/datetime";
import { useGiveDirectGrant } from "../hooks/use-access-mutations";
import { useCatalogue } from "../hooks/use-access-queries";
import { directRules, scopeRuleLabel } from "../lib/labels";
import {
  DirectGrantFormSchema,
  type DirectGrantFormValues,
  type Person,
} from "../schemas/access.schema";
import { FieldError, SensitivePill } from "./access-ui";
import { OptionSelect } from "./option-select";
import { IgPicker } from "./pickers";

type Errors = Partial<Record<keyof DirectGrantFormValues, string>>;

export function DirectGrantDialog({
  open,
  onOpenChange,
  person,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  person: Person;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-3xl border border-border bg-card">
        {/* Mounted only while open, so every opening starts empty. */}
        <DirectGrantForm person={person} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

export function DirectGrantForm({
  person,
  onDone,
}: {
  person: Person;
  onDone: () => void;
}) {
  const catalogue = useCatalogue();
  const give = useGiveDirectGrant(person.id);
  const [permission, setPermission] = useState<string | undefined>();
  const [rule, setRule] = useState<string | undefined>();
  const [igId, setIgId] = useState<string | undefined>();
  const [reason, setReason] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [errors, setErrors] = useState<Errors>({});

  const permissions = [...(catalogue.data?.permissions ?? [])].sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  const entry = permissions.find((p) => p.name === permission);
  const rules = directRules(entry);

  const pickPermission = (name: string) => {
    setPermission(name);
    const next = directRules(permissions.find((p) => p.name === name));
    setRule(next.length === 1 ? next[0] : undefined);
    setIgId(undefined);
  };

  const submit = () => {
    const parsed = DirectGrantFormSchema.safeParse({
      permission: permission ?? "",
      scope_rule: rule ?? "",
      ig_id: rule === "assigned" ? igId : undefined,
      reason,
      expires_at: expiresAt || undefined,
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
    const values = parsed.data;
    give.mutate(
      {
        permission: values.permission,
        scope_rule: values.scope_rule,
        reason: values.reason,
        ...(values.ig_id ? { ig_id: values.ig_id } : {}),
        ...(values.expires_at
          ? { expires_at: localInputToUtcIso(values.expires_at) }
          : {}),
      },
      { onSuccess: onDone },
    );
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Give a permission to {person.full_name}</DialogTitle>
        <DialogDescription>
          For a need no role covers. The reason is kept in the audit log.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="grant-permission">Permission</Label>
          <OptionSelect
            id="grant-permission"
            label="Permission"
            value={permission}
            onChange={pickPermission}
            placeholder={
              catalogue.isLoading
                ? "Loading permissions…"
                : "Choose a permission"
            }
            options={permissions.map((p) => ({
              value: p.name,
              label: `${p.name} — ${p.label}`,
            }))}
          />
          {entry?.sensitive && (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <SensitivePill /> Given everywhere only.
            </p>
          )}
          {errors.permission && <FieldError text={errors.permission} />}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="grant-rule">Reaches</Label>
          <OptionSelect
            id="grant-rule"
            label="How far it reaches"
            value={rule}
            onChange={(value) => {
              setRule(value);
              if (value !== "assigned") setIgId(undefined);
            }}
            disabled={!entry}
            placeholder={entry ? "Choose how far" : "Choose a permission first"}
            options={rules.map((r) => ({ value: r, label: scopeRuleLabel(r) }))}
          />
          {errors.scope_rule && <FieldError text={errors.scope_rule} />}
        </div>

        {rule === "assigned" && (
          <div className="space-y-1.5">
            <Label htmlFor="grant-ig">Interest group</Label>
            <IgPicker id="grant-ig" value={igId} onChange={setIgId} />
            {errors.ig_id && <FieldError text={errors.ig_id} />}
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="grant-reason">Reason</Label>
          <Textarea
            id="grant-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Why they need it, and for what"
            aria-invalid={!!errors.reason}
            maxLength={600}
          />
          {errors.reason && <FieldError text={errors.reason} />}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="grant-expires">Ends (optional)</Label>
          <Input
            id="grant-expires"
            type="datetime-local"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            aria-invalid={!!errors.expires_at}
          />
          {errors.expires_at && <FieldError text={errors.expires_at} />}
        </div>
      </div>

      <DialogFooter className="gap-3 pt-2">
        <Button type="button" variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="button" onClick={submit} disabled={give.isPending}>
          {give.isPending ? "Giving…" : "Give permission"}
        </Button>
      </DialogFooter>
    </>
  );
}
