"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { useFormContext } from "react-hook-form";
import { endpoints } from "@/api/endpoints";
import {
  FormDescription,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form";
import { MuidSearchInput } from "@/components/ui/muid-search-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CONTRIBUTION_TYPES, MEMBER_ROLES, type Option } from "../lib/labels";
import type {
  MemberFormValue,
  SubmissionFormValues,
  SubmissionType,
} from "../schemas";

const HELP: Partial<Record<SubmissionType, string>> = {
  MUMENT:
    "Add at least one core team member and one participant. Everyone must be a verified, current member of your campus.",
  IP: "Add at least one lead or core team member from your campus. Contributors can be from anywhere.",
  CVP: "Optional. Add the people who volunteered.",
};

function InlineSelect({
  label,
  value,
  options,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  options: Option[];
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-36" aria-label={label}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function MembersField({ type }: { type: SubmissionType }) {
  const { control } = useFormContext<SubmissionFormValues>();
  const roles = MEMBER_ROLES[type];
  const [role, setRole] = useState(roles[0].value);
  // Mirrors the backend: only these can come from outside the campus.
  const anyCampus = type === "CVP" || role === "CONTRIBUTOR";

  return (
    <FormField
      control={control}
      name="members"
      render={({ field, fieldState }) => {
        const members = field.value;
        const patch = (muid: string, change: Partial<MemberFormValue>) =>
          field.onChange(
            members.map((m) => (m.muid === muid ? { ...m, ...change } : m)),
          );
        const rowErrors = fieldState.error as unknown as
          | Record<number, Record<string, { message?: string }>>
          | undefined;

        return (
          <FormItem>
            <FormDescription>{HELP[type]}</FormDescription>
            <div className="flex flex-col gap-2 sm:flex-row">
              {roles.length > 1 && (
                <InlineSelect
                  label="Role of the people you add"
                  value={role}
                  options={roles}
                  onChange={setRole}
                />
              )}
              <div className="min-w-0 flex-1">
                <MuidSearchInput
                  placeholder="Search by name or MUID"
                  searchOptions={{
                    endpoint: endpoints.campusScore.memberSearch,
                    queryParam: "q",
                    campusOnly: !anyCampus,
                    excludedMuids: members.map((m) => m.muid),
                  }}
                  onSelectUser={(user) =>
                    field.onChange([
                      ...members,
                      {
                        muid: user.muid,
                        full_name: user.full_name,
                        user_type: role,
                        contribution_type: "",
                      },
                    ])
                  }
                />
              </div>
            </div>

            {members.length > 0 && (
              <ul className="max-h-96 space-y-2 overflow-y-auto rounded-md border border-border p-2">
                {members.map((m, index) => {
                  const problem = Object.values(rowErrors?.[index] ?? {})
                    .map((e) => e?.message)
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <li
                      key={m.muid}
                      className="flex flex-wrap items-center gap-2 rounded-md bg-muted/40 px-2.5 py-1.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {m.full_name}
                        </p>
                        <p className="truncate font-mono text-xs text-muted-foreground">
                          {m.muid}
                        </p>
                        {problem && (
                          <p className="text-xs text-destructive">{problem}</p>
                        )}
                      </div>
                      {type === "IP" && (
                        <InlineSelect
                          label={`Contribution of ${m.full_name}`}
                          placeholder="Contribution"
                          value={m.contribution_type}
                          options={CONTRIBUTION_TYPES}
                          onChange={(contribution_type) =>
                            patch(m.muid, { contribution_type })
                          }
                        />
                      )}
                      {roles.length > 1 && (
                        <InlineSelect
                          label={`Role of ${m.full_name}`}
                          value={m.user_type}
                          options={roles}
                          onChange={(user_type) => patch(m.muid, { user_type })}
                        />
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          field.onChange(
                            members.filter((other) => other.muid !== m.muid),
                          )
                        }
                        aria-label={`Remove ${m.full_name}`}
                        className="rounded-sm p-1 text-muted-foreground hover:text-destructive"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}
