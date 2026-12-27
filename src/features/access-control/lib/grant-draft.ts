/**
 * A role's grants while they are being edited
 *
 * 📍 src/features/access-control/lib/grant-draft.ts
 *
 * The permissions tab edits a draft (permission → scope rule) and saves the
 * whole set at once (`PUT /grants/`), after a preview. These pure functions
 * keep the draft and say how it differs from what is saved.
 */

import type { GrantInput, RoleGrant } from "../schemas/access.schema";

export type Draft = Readonly<Record<string, string>>;

export function draftFrom(grants: readonly RoleGrant[]): Draft {
  return Object.fromEntries(grants.map((g) => [g.permission, g.scope_rule]));
}

/** The draft as the API takes it, ordered by permission name. */
export function draftToGrants(draft: Draft): GrantInput[] {
  return Object.keys(draft)
    .sort()
    .map((permission) => ({ permission, scope_rule: draft[permission] }));
}

/**
 * The rule a newly ticked permission starts with: the narrowest one allowed
 * (the role's own scope before `everywhere`), so ticking a box never gives
 * more reach than the role is meant to have.
 */
export function defaultRule(allowed: readonly string[]): string | undefined {
  return allowed.find((rule) => rule !== "everywhere") ?? allowed[0];
}

/** Tick or untick a permission. A permission with no allowed rule stays out. */
export function toggle(
  draft: Draft,
  permission: string,
  allowed: readonly string[],
): Draft {
  if (permission in draft) {
    const { [permission]: _removed, ...rest } = draft;
    return rest;
  }
  const rule = defaultRule(allowed);
  return rule ? { ...draft, [permission]: rule } : draft;
}

/** Change the rule of a ticked permission, if the rule is allowed. */
export function setRule(
  draft: Draft,
  permission: string,
  rule: string,
  allowed: readonly string[],
): Draft {
  if (!(permission in draft) || !allowed.includes(rule)) return draft;
  return { ...draft, [permission]: rule };
}

export interface DraftDiff {
  added: GrantInput[];
  removed: GrantInput[];
  changed: { permission: string; from: string; to: string }[];
}

export function diffDraft(saved: Draft, draft: Draft): DraftDiff {
  const diff: DraftDiff = { added: [], removed: [], changed: [] };
  for (const permission of Object.keys(draft).sort()) {
    const to = draft[permission];
    const from = saved[permission];
    if (from === undefined) diff.added.push({ permission, scope_rule: to });
    else if (from !== to) diff.changed.push({ permission, from, to });
  }
  for (const permission of Object.keys(saved).sort()) {
    if (!(permission in draft))
      diff.removed.push({ permission, scope_rule: saved[permission] });
  }
  return diff;
}

export function diffSize(diff: DraftDiff): number {
  return diff.added.length + diff.removed.length + diff.changed.length;
}

/** True when every action of a bundle that can be given is ticked. */
export function bundleTicked(
  draft: Draft,
  actions: readonly string[],
  allowed: Readonly<Record<string, readonly string[]>>,
): boolean {
  const givable = actions.filter((a) => (allowed[a] ?? []).length > 0);
  return givable.length > 0 && givable.every((a) => a in draft);
}

/**
 * Tick a bundle's actions, or untick them all when they are all ticked.
 * Actions this role cannot hold are skipped; ticked ones keep their rule.
 */
export function toggleBundle(
  draft: Draft,
  actions: readonly string[],
  allowed: Readonly<Record<string, readonly string[]>>,
): Draft {
  if (bundleTicked(draft, actions, allowed)) {
    return Object.fromEntries(
      Object.entries(draft).filter(([p]) => !actions.includes(p)),
    );
  }
  let next = draft;
  for (const action of actions) {
    if (!(action in next)) next = toggle(next, action, allowed[action] ?? []);
  }
  return next;
}
