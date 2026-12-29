/**
 * Builds the PATCH body for the Edit Profile modal.
 */

import type {
  EditableProfile,
  EditProfileFormValues,
  UpdateProfileRequest,
  UserProfile,
} from "../schemas/profile.schema";

type DirtyFields = Partial<Record<keyof EditProfileFormValues, boolean>>;

/**
 * The PATCH body for the profile fields the modal changed, or null when none
 * did. Untouched fields fall back to the current values.
 *
 * The email is never sent. It changes only through Account settings, and
 * the Rust backend refuses an `email` naming another inbox with
 * `email_change_requires_verification` (mulearn-rs
 * crates/profile/src/account/edit.rs). A tab opened before such a change
 * would otherwise send the old address.
 */
export function buildProfileUpdate(
  data: EditProfileFormValues,
  dirtyFields: DirtyFields,
  editableProfile: EditableProfile | undefined,
  profile: UserProfile,
): UpdateProfileRequest | null {
  const hasProfileUpdates = Boolean(
    dirtyFields.full_name ||
      dirtyFields.mobile ||
      dirtyFields.gender ||
      dirtyFields.dob ||
      dirtyFields.district_id ||
      dirtyFields.communities,
  );
  if (!hasProfileUpdates) return null;

  const baseFullName =
    editableProfile?.full_name?.trim() || profile.full_name?.trim() || "";
  const baseMobile = editableProfile?.mobile?.trim() || profile.mobile || "";
  const baseGender = editableProfile?.gender?.trim() || profile.gender || "";
  const baseDob = editableProfile?.dob?.trim() || profile.dob || "";
  const baseDistrictId =
    editableProfile?.district?.id || profile.org_district_id || null;
  const baseCommunities = editableProfile?.communities ?? [];

  return {
    full_name: data.full_name?.trim() || baseFullName,
    mobile: data.mobile?.trim() || baseMobile,
    gender: data.gender?.trim() || baseGender,
    dob: data.dob?.trim() || baseDob,
    district_id: dirtyFields.district_id
      ? data.district_id || null
      : baseDistrictId,
    communities: dirtyFields.communities
      ? (data.communities ?? [])
      : baseCommunities,
  };
}
