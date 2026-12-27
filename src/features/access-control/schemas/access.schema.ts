/**
 * Access control schemas
 *
 * 📍 src/features/access-control/schemas/access.schema.ts
 *
 * Every response of the role editor API (mulearn-rs
 * docs/architecture/roles-editor-api.md, "Response shapes"), and the forms
 * that write to it. Types are inferred from these schemas; nothing else in
 * the feature declares a response type by hand.
 */

import { z } from "zod";

// ─── Building blocks ────────────────────────────────────────────────────────

/** A person as the editor names one. */
export const PersonSchema = z.object({
  id: z.string(),
  muid: z.string(),
  full_name: z.string(),
});

/** An interest group. */
export const GroupSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
});

/** A role as other records point at it. */
export const RoleRefSchema = z.object({
  id: z.string(),
  title: z.string(),
  key: z.string().nullable(),
  kind: z.string(),
});

/** Where a permission reaches: everywhere, or some interest groups. */
export const ScopeSchema = z.union([
  z.literal("everywhere"),
  z.object({ igs: z.array(GroupSchema) }),
]);

/** Why someone holds a permission: a role link, or a direct grant. */
export const BecauseSchema = z.union([
  z.object({ role: RoleRefSchema, link_id: z.string() }),
  z.object({ direct: z.string() }),
]);

/** The pagination block every paged list carries. */
export const PaginationSchema = z.object({
  count: z.number().optional(),
  totalPages: z.number().optional(),
  isNext: z.boolean().optional(),
  isPrev: z.boolean().optional(),
  nextPage: z.number().nullable().optional(),
});

const paged = <T extends z.ZodTypeAny>(item: T) =>
  z.object({ data: z.array(item), pagination: PaginationSchema });

/**
 * A name list in the catalogue. The contract lists names; an object with a
 * `name` is read the same way, so a richer catalogue does not break the page.
 */
const NameListSchema = z.array(
  z.union([
    z.string(),
    z.object({ name: z.string() }).transform((entry) => entry.name),
  ]),
);

// ─── Catalogue ──────────────────────────────────────────────────────────────

export const CatalogueEntrySchema = z.object({
  name: z.string(),
  area: z.string(),
  label: z.string(),
  sensitive: z.boolean(),
  /** Scope kinds the permission may be held at ("none" = everywhere). */
  scopes: z.array(z.string()),
});

export const BundleSchema = z.object({
  name: z.string(),
  label: z.string(),
  actions: z.array(z.string()),
});

export const CatalogueSchema = z.object({
  permissions: z.array(CatalogueEntrySchema),
  bundles: z.array(BundleSchema),
  scope_rules: NameListSchema,
  scope_kinds: NameListSchema,
  role_kinds: NameListSchema,
});

// ─── Roles ──────────────────────────────────────────────────────────────────

export const RoleSchema = z.object({
  id: z.string(),
  key: z.string().nullable(),
  title: z.string(),
  description: z.string().nullable(),
  kind: z.string(),
  scope_kind: z.string(),
  locked: z.boolean(),
  /** True for the Admins role only: nothing about it changes here. */
  read_only: z.boolean(),
  /** A role that only marks accounts (Student, member roles, account states): it takes no grants. */
  marks: z.boolean(),
  holders: z.number(),
  grants: z.number(),
  created_at: z.string().nullable(),
});

export const RoleGrantSchema = z.object({
  permission: z.string(),
  scope_rule: z.string(),
  created_by: PersonSchema.nullable(),
  created_at: z.string().nullable(),
});

export const RoleDetailSchema = z.object({
  role: RoleSchema,
  grants: z.array(RoleGrantSchema),
  /** For each permission, the scope rules it may use on this role. */
  allowed: z.record(z.string(), z.array(z.string())),
});

export const RoleListSchema = z.object({ roles: z.array(RoleSchema) });

/** One held link of a role. */
export const HolderSchema = z.object({
  link_id: z.string(),
  user: PersonSchema,
  ig: GroupSchema.nullable(),
  assigned_by: PersonSchema.nullable(),
  created_at: z.string().nullable(),
  expires_at: z.string().nullable(),
});

export const HolderPageSchema = paged(HolderSchema);

// ─── People ─────────────────────────────────────────────────────────────────

/**
 * One of a person's links. `state` names it; the three flags, when sent,
 * say why a link is not held.
 */
export const PersonLinkSchema = z.object({
  link_id: z.string(),
  role: RoleRefSchema,
  ig: GroupSchema.nullable(),
  state: z.string(),
  inactive: z.boolean().optional(),
  revoked: z.boolean().optional(),
  expired: z.boolean().optional(),
  assigned_by: PersonSchema.nullable(),
  created_at: z.string().nullable(),
  expires_at: z.string().nullable(),
  revoked_at: z.string().nullable(),
});

export const DirectGrantSchema = z.object({
  id: z.string(),
  permission: z.string(),
  scope_rule: z.string(),
  ig: GroupSchema.nullable(),
  reason: z.string(),
  expires_at: z.string().nullable(),
  expired: z.boolean(),
  created_by: PersonSchema.nullable(),
  created_at: z.string().nullable(),
});

export const EffectiveSchema = z.object({
  permission: z.string(),
  scope: ScopeSchema,
  because: z.array(BecauseSchema),
});

export const PersonAccessSchema = z.object({
  user: PersonSchema,
  links: z.array(PersonLinkSchema),
  direct: z.array(DirectGrantSchema),
  effective: z.array(EffectiveSchema),
});

// ─── Permissions, check, audit ──────────────────────────────────────────────

export const PermissionDetailSchema = z.object({
  permission: CatalogueEntrySchema,
  roles: z.array(
    z.object({
      role: RoleRefSchema,
      scope_rule: z.string(),
      holders: z.number(),
    }),
  ),
  direct: z.array(
    z.object({
      id: z.string(),
      user: PersonSchema,
      scope_rule: z.string(),
      ig: GroupSchema.nullable(),
      reason: z.string(),
      expires_at: z.string().nullable(),
    }),
  ),
});

export const CheckResultSchema = z.object({
  user: PersonSchema,
  permission: z.string(),
  ig: GroupSchema.nullable(),
  allowed: z.boolean(),
  scope: ScopeSchema.nullable(),
  because: z.array(BecauseSchema),
});

export const AuditEntrySchema = z.object({
  id: z.string(),
  created_at: z.string(),
  /** Null for the break-glass command, which runs without an actor. */
  actor: PersonSchema.nullable(),
  action: z.string(),
  role: RoleRefSchema.nullable(),
  user: PersonSchema.nullable(),
  before: z.unknown(),
  after: z.unknown(),
  reason: z.string().nullable(),
  undoes: z.string().nullable(),
  undone_by: z.string().nullable(),
  undoable: z.boolean(),
});

export const AuditPageSchema = paged(AuditEntrySchema);

// ─── Writes ─────────────────────────────────────────────────────────────────

export const GrantInputSchema = z.object({
  permission: z.string(),
  scope_rule: z.string(),
});

export const GrantsPreviewSchema = z.object({
  added: z.array(GrantInputSchema),
  removed: z.array(GrantInputSchema),
  changed: z.array(
    z.object({ permission: z.string(), from: z.string(), to: z.string() }),
  ),
  /** How many people hold the role, so gain or lose these permissions. */
  holders: z.number(),
});

export const RoleSavedSchema = z.object({ role: RoleSchema });
export const GrantsSavedSchema = z.object({
  role: RoleSchema,
  grants: z.array(RoleGrantSchema),
});
export const LinkCreatedSchema = z.object({ link: HolderSchema });
export const GrantCreatedSchema = z.object({ grant: DirectGrantSchema });
export const UndoneSchema = z.object({ entry: AuditEntrySchema });
export const EmptySchema = z.object({}).passthrough();

// ─── Me ─────────────────────────────────────────────────────────────────────

export const MyAccessSchema = z.object({
  permissions: z.array(
    z.object({
      name: z.string(),
      scope: z.union([
        z.literal("everywhere"),
        z.object({ igs: z.array(z.string()) }),
      ]),
    }),
  ),
});

// ─── Forms ──────────────────────────────────────────────────────────────────

/** True when a local or ISO date string is a moment still to come. */
export function isFuture(value: string, now: Date = new Date()): boolean {
  const at = new Date(value);
  return !Number.isNaN(at.getTime()) && at.getTime() > now.getTime();
}

const optionalFuture = z
  .string()
  .optional()
  .refine((value) => !value || isFuture(value), {
    message: "Pick a time in the future.",
  });

export const RoleFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Give the role a name.")
    .max(75, "At most 75 characters."),
  description: z.string().trim().max(300, "At most 300 characters."),
});

export const CreateRoleFormSchema = RoleFormSchema.extend({
  scope_kind: z.string().min(1, "Pick where the role is given."),
});

export const AssignFormSchema = z
  .object({
    user_id: z.string().min(1, "Pick a person."),
    ig_id: z.string().optional(),
    expires_at: optionalFuture,
    needs_ig: z.boolean(),
  })
  .refine((form) => !form.needs_ig || !!form.ig_id, {
    message: "Pick the interest group.",
    path: ["ig_id"],
  });

export const DirectGrantFormSchema = z
  .object({
    permission: z.string().min(1, "Pick a permission."),
    scope_rule: z.string().min(1, "Pick how far it reaches."),
    ig_id: z.string().optional(),
    reason: z
      .string()
      .trim()
      .min(1, "Say why they need it.")
      .max(300, "At most 300 characters."),
    expires_at: optionalFuture,
  })
  .refine((form) => form.scope_rule !== "assigned" || !!form.ig_id, {
    message: "Pick the interest group.",
    path: ["ig_id"],
  });

// ─── Types ──────────────────────────────────────────────────────────────────

export type Person = z.infer<typeof PersonSchema>;
export type Group = z.infer<typeof GroupSchema>;
export type RoleRef = z.infer<typeof RoleRefSchema>;
export type Scope = z.infer<typeof ScopeSchema>;
export type Because = z.infer<typeof BecauseSchema>;
export type Pagination = z.infer<typeof PaginationSchema>;
export type CatalogueEntry = z.infer<typeof CatalogueEntrySchema>;
export type Bundle = z.infer<typeof BundleSchema>;
export type Catalogue = z.infer<typeof CatalogueSchema>;
export type Role = z.infer<typeof RoleSchema>;
export type RoleGrant = z.infer<typeof RoleGrantSchema>;
export type RoleDetail = z.infer<typeof RoleDetailSchema>;
export type Holder = z.infer<typeof HolderSchema>;
export type HolderPage = z.infer<typeof HolderPageSchema>;
export type PersonLink = z.infer<typeof PersonLinkSchema>;
export type DirectGrant = z.infer<typeof DirectGrantSchema>;
export type Effective = z.infer<typeof EffectiveSchema>;
export type PersonAccess = z.infer<typeof PersonAccessSchema>;
export type PermissionDetail = z.infer<typeof PermissionDetailSchema>;
export type CheckResult = z.infer<typeof CheckResultSchema>;
export type AuditEntry = z.infer<typeof AuditEntrySchema>;
export type AuditPage = z.infer<typeof AuditPageSchema>;
export type GrantInput = z.infer<typeof GrantInputSchema>;
export type GrantsPreview = z.infer<typeof GrantsPreviewSchema>;
export type MyAccess = z.infer<typeof MyAccessSchema>;
export type RoleFormValues = z.infer<typeof RoleFormSchema>;
export type CreateRoleFormValues = z.infer<typeof CreateRoleFormSchema>;
export type AssignFormValues = z.infer<typeof AssignFormSchema>;
export type DirectGrantFormValues = z.infer<typeof DirectGrantFormSchema>;
