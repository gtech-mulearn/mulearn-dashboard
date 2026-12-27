import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GrantsPreview } from "../schemas/access.schema";
import { admins, catalogue, role, roleDetail } from "../testing/fixtures";

const mocks = vi.hoisted(() => ({
  preview: {
    mutate: vi.fn(),
    data: undefined as GrantsPreview | undefined,
    error: null as unknown,
    isPending: false,
  },
  save: { mutate: vi.fn(), isPending: false },
}));

vi.mock("../hooks/use-access-mutations", () => ({
  usePreviewGrants: () => mocks.preview,
  useSaveGrants: () => mocks.save,
}));
vi.mock("./option-select", () => import("../testing/native-option-select"));

import { RolePermissionsTab } from "./role-permissions-tab";

function renderTab(
  detail = roleDetail(),
  canEdit = true,
): ReturnType<typeof render> {
  return render(
    <RolePermissionsTab
      detail={detail}
      catalogue={catalogue}
      canEdit={canEdit}
    />,
  );
}

const row = (name: string) =>
  screen
    .getByText(name, { selector: "span.font-mono" })
    .closest("li") as HTMLElement;

describe("RolePermissionsTab", () => {
  beforeEach(() => {
    mocks.preview.mutate.mockReset();
    mocks.save.mutate.mockReset();
    mocks.preview.data = undefined;
    mocks.preview.error = null;
  });

  it("groups permissions by area and ticks what the role holds", () => {
    renderTab();
    expect(screen.getByText("Location")).toBeInTheDocument();
    expect(screen.getByText("Event")).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Grant location.view" }),
    ).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "Grant event.create" }),
    ).not.toBeChecked();
    expect(
      within(row("voucher.create")).getByText("Sensitive"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/not saved/)).not.toBeInTheDocument();
  });

  it("marks a draft change, previews it on the server, then saves the set", () => {
    const { rerender } = renderTab();
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Grant event.create" }),
    );
    expect(within(row("event.create")).getByText("Adding")).toBeInTheDocument();
    expect(screen.getByText("1 change not saved")).toBeInTheDocument();

    const grants = [
      { permission: "event.create", scope_rule: "everywhere" },
      { permission: "location.view", scope_rule: "everywhere" },
    ];
    fireEvent.click(screen.getByRole("button", { name: "Preview impact" }));
    expect(mocks.preview.mutate).toHaveBeenCalledWith(grants);

    mocks.preview.data = {
      added: [{ permission: "event.create", scope_rule: "everywhere" }],
      removed: [],
      changed: [],
      holders: 3,
    };
    rerender(
      <RolePermissionsTab
        detail={roleDetail()}
        catalogue={catalogue}
        canEdit
      />,
    );
    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByText(/3\s+people hold this role/),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Adding")).toBeInTheDocument();

    fireEvent.click(
      within(dialog).getByRole("button", { name: "Save grants" }),
    );
    expect(mocks.save.mutate).toHaveBeenCalledWith(
      { grants, reason: "" },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it("marks a removal and lets the draft be discarded", () => {
    renderTab();
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Grant location.view" }),
    );
    expect(
      within(row("location.view")).getByText("Removing"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(
      screen.getByRole("checkbox", { name: "Grant location.view" }),
    ).toBeChecked();
    expect(screen.queryByText(/not saved/)).not.toBeInTheDocument();
  });

  it("offers only the scope rules the role's kind allows", () => {
    renderTab(
      roleDetail({
        role: role({ scope_kind: "ig" }),
        allowed: {
          "location.view": ["everywhere"],
          "event.create": ["everywhere", "assigned"],
          "location.edit": [],
          "voucher.create": [],
        },
      }),
    );
    expect(
      screen.getByRole("checkbox", { name: "Grant location.edit" }),
    ).toBeDisabled();
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Grant event.create" }),
    );
    const select = screen.getByRole("combobox", {
      name: "How far event.create reaches",
    }) as HTMLSelectElement;
    expect(select.value).toBe("assigned");
    expect([...select.options].map((o) => o.value).filter(Boolean)).toEqual([
      "everywhere",
      "assigned",
    ]);
    fireEvent.change(select, { target: { value: "everywhere" } });
    expect(select.value).toBe("everywhere");
  });

  it("ticks and unticks a bundle", () => {
    renderTab();
    fireEvent.click(
      screen.getByRole("button", { name: "Tick Location admin" }),
    );
    expect(
      screen.getByRole("checkbox", { name: "Grant location.edit" }),
    ).toBeChecked();
    fireEvent.click(
      screen.getByRole("button", { name: "Untick Location admin" }),
    );
    expect(
      screen.getByRole("checkbox", { name: "Grant location.view" }),
    ).not.toBeChecked();
  });

  it("filters to what is included", () => {
    renderTab();
    fireEvent.click(screen.getByRole("button", { name: "Included · 1" }));
    expect(screen.queryByText("event.create")).not.toBeInTheDocument();
    expect(screen.getByText("location.view")).toBeInTheDocument();
  });

  it("is read-only for the Admins role", () => {
    renderTab(roleDetail({ role: admins }));
    expect(
      screen.getByText(/always holds every permission/),
    ).toBeInTheDocument();
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    expect(screen.getAllByRole("img", { name: "Granted" })).toHaveLength(1);
    expect(
      screen.queryByRole("button", { name: /Tick/ }),
    ).not.toBeInTheDocument();
  });

  it("is read-only without access.edit", () => {
    renderTab(roleDetail(), false);
    expect(screen.getByText(/You can look but not change/)).toBeInTheDocument();
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
  });

  it("shows no grant list for a label", () => {
    renderTab(roleDetail({ role: role({ kind: "label", title: "Student" }) }));
    expect(screen.getByText(/Student is a label/)).toBeInTheDocument();
    expect(screen.queryByText("location.view")).not.toBeInTheDocument();
  });

  it("shows no grant list for a role that only marks accounts", () => {
    renderTab(
      roleDetail({
        role: role({ kind: "system", title: "Suspended", marks: true }),
      }),
    );
    expect(
      screen.getByText(/Suspended only marks accounts/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });
});
