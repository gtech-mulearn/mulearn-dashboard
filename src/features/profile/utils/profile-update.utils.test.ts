import { describe, expect, it } from "vitest";
import type {
  EditableProfile,
  EditProfileFormValues,
  UserProfile,
} from "../schemas/profile.schema";
import { buildProfileUpdate } from "./profile-update.utils";

const profile = {
  full_name: "Asha Nair",
  email: "new@example.com",
  mobile: "9876543210",
  gender: "Female",
  dob: "2000-01-01",
  org_district_id: "d-1",
} as unknown as UserProfile;

// A tab opened before the email was changed in Account settings still holds
// the old address.
const staleEditable = {
  full_name: "Asha Nair",
  email: "old@example.com",
  mobile: "9876543210",
  gender: "Female",
  dob: "2000-01-01",
  district: { id: "d-1" },
  communities: ["c-1"],
} as unknown as EditableProfile;

const form = {
  full_name: "  Asha N  ",
  email: "old@example.com",
  mobile: "",
  gender: "",
  dob: "",
  district_id: "",
  communities: ["c-2"],
} as unknown as EditProfileFormValues;

describe("buildProfileUpdate", () => {
  it("never sends the email, so a stale tab cannot revert a verified change", () => {
    const body = buildProfileUpdate(
      form,
      { full_name: true, email: true },
      staleEditable,
      profile,
    );
    expect(body).not.toBeNull();
    expect(body).not.toHaveProperty("email");
    expect(body?.full_name).toBe("Asha N");
  });

  it("keeps the current values for fields the form left empty", () => {
    expect(
      buildProfileUpdate(form, { full_name: true }, staleEditable, profile),
    ).toEqual({
      full_name: "Asha N",
      mobile: "9876543210",
      gender: "Female",
      dob: "2000-01-01",
      district_id: "d-1",
      communities: ["c-1"],
    });
  });

  it("sends the changed district and communities, and null for a cleared district", () => {
    const body = buildProfileUpdate(
      form,
      { district_id: true, communities: true },
      staleEditable,
      profile,
    );
    expect(body?.district_id).toBeNull();
    expect(body?.communities).toEqual(["c-2"]);
  });

  it("falls back to the profile when the editable profile has not loaded", () => {
    const body = buildProfileUpdate(
      { ...form, full_name: "" },
      { mobile: true },
      undefined,
      profile,
    );
    expect(body?.full_name).toBe("Asha Nair");
    expect(body?.district_id).toBe("d-1");
    expect(body?.communities).toEqual([]);
  });

  it("sends nothing when only the email or the photo changed", () => {
    expect(
      buildProfileUpdate(
        form,
        { email: true, profile_pic: true },
        staleEditable,
        profile,
      ),
    ).toBeNull();
  });
});
