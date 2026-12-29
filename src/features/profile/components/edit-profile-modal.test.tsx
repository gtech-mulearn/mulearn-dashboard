import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { UserProfile } from "../schemas/profile.schema";
import { EditProfileModal } from "./edit-profile-modal";

const empty = { data: undefined };

vi.mock("../hooks", () => ({
  useCommunities: () => empty,
  useCountries: () => empty,
  useDistricts: () => empty,
  useEditableProfile: () => empty,
  useOrganizationData: () => empty,
  useStates: () => empty,
}));

vi.mock("@/features/manage-users/components", () => ({
  MultiSelectDropdown: () => null,
}));

const profile = {
  id: "u-1",
  full_name: "Asha Nair",
  email: "asha@example.com",
  mobile: "9876543210",
  gender: "Female",
  dob: "2000-01-01",
  profile_pic: null,
  roles: [],
} as unknown as UserProfile;

describe("EditProfileModal email", () => {
  it("shows the email read-only and points to Account settings to change it", () => {
    render(
      <EditProfileModal
        open
        onOpenChange={vi.fn()}
        profile={profile}
        onSave={vi.fn()}
      />,
    );

    const email = screen.getByLabelText("Email");
    expect(email).toHaveValue("asha@example.com");
    expect(email).toHaveAttribute("readonly");
    expect(email).toHaveAttribute("aria-readonly", "true");
    expect(
      screen.getByRole("link", { name: "Account settings" }),
    ).toHaveAttribute("href", "/dashboard/settings/account");
  });
});
