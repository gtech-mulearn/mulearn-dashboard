"use client";

/**
 * A role's permissions: grouped by area, edited as a draft, saved as a set
 * after a server preview.
 *
 * 📍 src/features/access-control/components/role-permissions-tab.tsx
 *
 * Mount it with a `key` that changes when the saved grants change, so the
 * draft starts again from what the server holds.
 */

import { Check, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { usePreviewGrants, useSaveGrants } from "../hooks/use-access-mutations";
import {
  bundleTicked,
  type Draft,
  diffDraft,
  diffSize,
  draftFrom,
  draftToGrants,
  setRule,
  toggle,
  toggleBundle,
} from "../lib/grant-draft";
import { groupByArea, matches, scopeRuleLabel } from "../lib/labels";
import type {
  Catalogue,
  CatalogueEntry,
  RoleDetail,
} from "../schemas/access.schema";
import {
  FilterChips,
  InfoNote,
  ScopeRulePill,
  SectionCard,
  SensitivePill,
} from "./access-ui";
import { GrantsPreviewDialog } from "./grants-preview-dialog";
import { OptionSelect } from "./option-select";

type View = "all" | "included";

function ChangePill({ kind }: { kind: "added" | "removed" | "changed" }) {
  const style = {
    added: "bg-success/10 text-success border-success/20",
    removed: "bg-destructive/10 text-destructive border-destructive/20",
    changed: "bg-warning/10 text-warning border-warning/20",
  }[kind];
  const text = { added: "Adding", removed: "Removing", changed: "Changing" }[
    kind
  ];
  return (
    <span
      className={cn(
        "rounded-full border px-2 py-0.5 text-xs font-semibold",
        style,
      )}
    >
      {text}
    </span>
  );
}

export function RolePermissionsTab({
  detail,
  catalogue,
  canEdit,
}: {
  detail: RoleDetail;
  catalogue: Catalogue;
  canEdit: boolean;
}) {
  const { role, allowed } = detail;
  const saved = useMemo(() => draftFrom(detail.grants), [detail.grants]);
  const [draft, setDraft] = useState<Draft>(saved);
  const [view, setView] = useState<View>("all");
  const [query, setQuery] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const preview = usePreviewGrants(role.id);
  const save = useSaveGrants(role.id);

  const isLabel = role.kind === "label";
  const editable = canEdit && !role.read_only && !isLabel;
  const diff = diffDraft(saved, draft);
  const changes = diffSize(diff);
  const changeOf = (name: string) =>
    diff.added.some((g) => g.permission === name)
      ? "added"
      : diff.removed.some((g) => g.permission === name)
        ? "removed"
        : diff.changed.some((g) => g.permission === name)
          ? "changed"
          : null;

  const visible = (entry: CatalogueEntry) =>
    (view === "all" || entry.name in draft || entry.name in saved) &&
    matches(query, entry.name, entry.label);
  const groups = groupByArea(catalogue.permissions)
    .map((g) => ({ ...g, permissions: g.permissions.filter(visible) }))
    .filter((g) => g.permissions.length > 0);

  const openReview = () => {
    preview.mutate(draftToGrants(draft));
    setReviewing(true);
  };

  if (isLabel) {
    return (
      <InfoNote>
        {role.title} is a label: boards, ranks and member lists read it, and it
        grants no permission. Labels take no grants.
      </InfoNote>
    );
  }

  return (
    <div className="space-y-4">
      {role.read_only ? (
        <InfoNote>
          The Admins role always holds every permission, including ones
          developers add later. Nobody can change that here.
        </InfoNote>
      ) : (
        !canEdit && (
          <InfoNote>
            You can look but not change: changing a role needs{" "}
            <code className="font-mono">access.edit</code>.
          </InfoNote>
        )
      )}

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <FilterChips
          label="Show"
          value={view}
          onChange={(v) => setView(v as View)}
          options={[
            { value: "all", label: "All permissions" },
            {
              value: "included",
              label: `Included · ${Object.keys(draft).length}`,
            },
          ]}
        />
        <div className="relative md:w-72">
          <Search
            className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            aria-label="Search permissions"
            placeholder="Search permissions"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {groups.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No permissions match. Try another word or show all permissions.
        </p>
      )}

      {groups.map((group) => {
        const included = group.permissions.filter((p) => p.name in draft);
        const bundles = catalogue.bundles.filter((b) =>
          b.actions.some((a) => group.permissions.some((p) => p.name === a)),
        );
        return (
          <SectionCard
            key={group.area}
            title={group.label}
            action={
              <div className="flex flex-wrap items-center gap-2">
                {editable &&
                  bundles.map((bundle) => (
                    <Button
                      key={bundle.name}
                      size="sm"
                      variant="secondary"
                      aria-pressed={bundleTicked(
                        draft,
                        bundle.actions,
                        allowed,
                      )}
                      onClick={() =>
                        setDraft((d) =>
                          toggleBundle(d, bundle.actions, allowed),
                        )
                      }
                    >
                      {bundleTicked(draft, bundle.actions, allowed)
                        ? `Untick ${bundle.label}`
                        : `Tick ${bundle.label}`}
                    </Button>
                  ))}
                <span className="text-xs text-muted-foreground">
                  {included.length} of {group.permissions.length} included
                </span>
              </div>
            }
          >
            <ul className="divide-y">
              {group.permissions.map((entry) => {
                const rules = allowed[entry.name] ?? [];
                const ticked = entry.name in draft;
                const change = changeOf(entry.name);
                const id = `grant-${entry.name}`;
                return (
                  <li
                    key={entry.name}
                    className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      {editable ? (
                        <Checkbox
                          id={id}
                          checked={ticked}
                          disabled={!ticked && rules.length === 0}
                          onCheckedChange={() =>
                            setDraft((d) => toggle(d, entry.name, rules))
                          }
                          aria-label={`Grant ${entry.name}`}
                          className="mt-0.5"
                        />
                      ) : (
                        <span
                          className={cn(
                            "mt-0.5 flex size-4 items-center justify-center rounded-[4px] border",
                            ticked
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-input",
                          )}
                          role="img"
                          aria-label={ticked ? "Granted" : "Not granted"}
                        >
                          {ticked && <Check className="size-3" aria-hidden />}
                        </span>
                      )}
                      <label
                        htmlFor={editable ? id : undefined}
                        className="min-w-0"
                      >
                        <span className="block font-mono text-sm">
                          {entry.name}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {entry.label}
                          {!ticked && rules.length === 0 && (
                            <> · can't be given on a role of this kind</>
                          )}
                        </span>
                      </label>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      {change && <ChangePill kind={change} />}
                      {entry.sensitive && <SensitivePill />}
                      {ticked &&
                        (editable && rules.length > 1 ? (
                          <OptionSelect
                            label={`How far ${entry.name} reaches`}
                            value={draft[entry.name]}
                            onChange={(rule) =>
                              setDraft((d) =>
                                setRule(d, entry.name, rule, rules),
                              )
                            }
                            options={rules.map((rule) => ({
                              value: rule,
                              label: scopeRuleLabel(rule),
                            }))}
                            className="h-8 w-44"
                          />
                        ) : (
                          <ScopeRulePill rule={draft[entry.name]} />
                        ))}
                      {!ticked && change === "removed" && (
                        <ScopeRulePill rule={saved[entry.name]} />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </SectionCard>
        );
      })}

      {editable && changes > 0 && (
        <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3 shadow-lg">
          <p className="text-sm font-medium">
            {changes} {changes === 1 ? "change" : "changes"} not saved
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setDraft(saved)}>
              Discard
            </Button>
            <Button onClick={openReview}>Preview impact</Button>
          </div>
        </div>
      )}

      <GrantsPreviewDialog
        open={reviewing}
        onOpenChange={setReviewing}
        roleTitle={role.title}
        preview={preview.data}
        previewError={preview.error}
        previewing={preview.isPending}
        saving={save.isPending}
        onSave={(reason) =>
          save.mutate(
            { grants: draftToGrants(draft), reason },
            { onSuccess: () => setReviewing(false) },
          )
        }
      />
    </div>
  );
}
