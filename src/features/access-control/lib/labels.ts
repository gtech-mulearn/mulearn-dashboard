/**
 * Access control labels and small formatters
 *
 * 📍 src/features/access-control/lib/labels.ts
 *
 * The API speaks in stored names (`ig_campus`, `own_zone`, `career_lab`);
 * people read these words instead. Unknown names fall back to a readable
 * form of the name, so a value added on the server still shows.
 */

import { formatDistanceToNowStrict } from "date-fns";
import type {
  Because,
  CatalogueEntry,
  PersonLink,
  Scope,
} from "../schemas/access.schema";

/** "career_lab" → "Career lab". */
export function humanize(name: string): string {
  const words = name.replace(/[_.]+/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : name;
}

function lookup(map: Record<string, string>, name: string): string {
  return map[name] ?? humanize(name);
}

/** Where a role is given (`role.scope_kind`). */
export const SCOPE_KIND_LABELS: Record<string, string> = {
  none: "Everywhere",
  ig: "Interest group",
  ig_campus: "IG chapter",
  campus: "Campus",
  zone: "Zone",
  district: "District",
};

/** How far one grant reaches. */
export const SCOPE_RULE_LABELS: Record<string, string> = {
  everywhere: "Everywhere",
  assigned: "Their interest group",
  own_campus: "Their campus",
  own_zone: "Their zone",
  own_district: "Their district",
};

export const ROLE_KIND_LABELS: Record<string, string> = {
  system: "System",
  access: "Access",
  label: "Label",
};

const AREA_LABELS: Record<string, string> = {
  ig: "Interest groups",
  org_link: "Organisation links",
  push_config: "Push settings",
  team_notify: "Team notifications",
  short_link: "Short links",
  error_log: "Error log",
  task_report: "Task reports",
  problem_statement: "Problem statements",
  media_content: "Media content",
  community_partner: "Community partners",
  access: "Access control",
};

export const scopeKindLabel = (name: string) => lookup(SCOPE_KIND_LABELS, name);
export const scopeRuleLabel = (name: string) => lookup(SCOPE_RULE_LABELS, name);
export const roleKindLabel = (name: string) => lookup(ROLE_KIND_LABELS, name);
export const areaLabel = (name: string) => lookup(AREA_LABELS, name);

/** Scope kinds whose links name an interest group. */
export function needsGroup(scopeKind: string): boolean {
  return scopeKind === "ig" || scopeKind === "ig_campus";
}

/** "Everywhere", or the group names. */
export function scopeText(scope: Scope | null): string {
  if (scope === null) return "Nowhere";
  if (scope === "everywhere") return "Everywhere";
  return scope.igs.length
    ? scope.igs.map((ig) => ig.name).join(", ")
    : "Nowhere";
}

/** The role, or "Given directly", that a `because` entry names. */
export function becauseText(because: Because): string {
  return "role" in because ? because.role.title : "Given directly";
}

/**
 * Why a link is or is not held. The flags win over `state`, so a link the
 * server marks revoked never reads as held.
 */
export function linkState(link: PersonLink): string {
  if (link.revoked || link.revoked_at) return "revoked";
  if (link.expired) return "expired";
  if (link.inactive) return "inactive";
  return link.state;
}

/** Map a scope kind to the grant rule that reaches it. */
const RULE_FOR_KIND: Record<string, string> = {
  none: "everywhere",
  ig: "assigned",
  ig_campus: "assigned",
  campus: "own_campus",
  zone: "own_zone",
  district: "own_district",
};

/**
 * The rules a direct grant of this permission may use: one per scope kind
 * the permission is held at, in a fixed order, no repeats.
 */
export function directRules(entry: CatalogueEntry | undefined): string[] {
  if (!entry) return [];
  const rules = new Set(entry.scopes.map((kind) => RULE_FOR_KIND[kind]));
  return Object.keys(SCOPE_RULE_LABELS).filter((rule) => rules.has(rule));
}

export interface AreaGroup {
  area: string;
  label: string;
  permissions: CatalogueEntry[];
}

/** Permissions grouped by area, areas in the order they first appear. */
export function groupByArea(permissions: CatalogueEntry[]): AreaGroup[] {
  const groups = new Map<string, AreaGroup>();
  for (const entry of permissions) {
    const group = groups.get(entry.area);
    if (group) group.permissions.push(entry);
    else
      groups.set(entry.area, {
        area: entry.area,
        label: areaLabel(entry.area),
        permissions: [entry],
      });
  }
  return [...groups.values()];
}

/** "3 minutes ago"; "—" for a missing or unreadable time. */
export function relativeTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return "—";
  return formatDistanceToNowStrict(at, { addSuffix: true });
}

/** True when a permission or person matches a free-text search. */
export function matches(query: string, ...fields: (string | null)[]): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return fields.some((field) => field?.toLowerCase().includes(q));
}
