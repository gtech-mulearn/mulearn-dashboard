import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { admins, catalogue, ravi, role, webGroup } from "../testing/fixtures";

const mocks = vi.hoisted(() => ({
  assign: vi.fn(),
  give: vi.fn(),
  roles: [] as unknown[],
  manage: false,
}));

vi.mock("../hooks/use-access-queries", () => ({
  useRoles: () => ({ data: mocks.roles, isLoading: false }),
  useHoldsEverywhere: () => mocks.manage,
  useCatalogue: () => ({ data: catalogue, isLoading: false }),
  useIgOptions: () => ({
    data: [webGroup],
    isLoading: false,
    isError: false,
  }),
}));
vi.mock("../hooks/use-access-mutations", () => ({
  useAssignRole: () => ({ mutate: mocks.assign, isPending: false }),
  useGiveDirectGrant: () => ({ mutate: mocks.give, isPending: false }),
}));
vi.mock("./option-select", () => import("../testing/native-option-select"));
vi.mock("@/components/ui/muid-search-input", () => ({
  MuidSearchInput: ({
    onSelectUser,
  }: {
    onSelectUser: (user: typeof ravi) => void;
  }) => (
    <button type="button" onClick={() => onSelectUser(ravi)}>
      Pick Ravi
    </button>
  ),
}));

import { AssignRoleDialog, givableRoles } from "./assign-role-dialog";
import { DirectGrantDialog } from "./direct-grant-dialog";

const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const choose = (label: string, value: string) =>
  fireEvent.change(screen.getByRole("combobox", { name: label }), {
    target: { value },
  });

beforeEach(() => {
  mocks.assign.mockReset();
  mocks.give.mockReset();
  mocks.roles = [];
});

describe("givableRoles", () => {
  it("leaves out the Admins role and labels, and system roles without role.manage", () => {
    const reviewer = role();
    const judges = role({ id: "j", kind: "system" });
    const all = [admins, reviewer, role({ id: "x", kind: "label" }), judges];
    expect(givableRoles(all, false)).toEqual([reviewer]);
    expect(givableRoles(all, true)).toEqual([reviewer, judges]);
  });
});

describe("AssignRoleDialog", () => {
  it("needs a person", () => {
    render(<AssignRoleDialog open onOpenChange={vi.fn()} role={role()} />);
    click("Give role");
    expect(screen.getByRole("alert")).toHaveTextContent("Pick a person.");
    expect(mocks.assign).not.toHaveBeenCalled();
  });

  it("gives a role that needs no group", () => {
    const onOpenChange = vi.fn();
    render(<AssignRoleDialog open onOpenChange={onOpenChange} role={role()} />);
    click("Pick Ravi");
    expect(screen.getByText("Ravi Menon")).toBeInTheDocument();
    expect(screen.queryByLabelText("Interest group")).not.toBeInTheDocument();
    click("Give role");
    expect(mocks.assign).toHaveBeenCalledWith(
      { roleId: "r-reviewer", payload: { user_id: "u-ravi" } },
      expect.anything(),
    );
    mocks.assign.mock.calls[0][1].onSuccess();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("needs an interest group for an ig role, then sends it", () => {
    render(
      <AssignRoleDialog
        open
        onOpenChange={vi.fn()}
        role={role({ scope_kind: "ig" })}
        person={ravi}
      />,
    );
    expect(
      screen.queryByRole("button", { name: /Change person/ }),
    ).not.toBeInTheDocument();
    click("Give role");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Pick the interest group.",
    );
    choose("Interest group", "ig-web");
    click("Give role");
    expect(mocks.assign).toHaveBeenCalledWith(
      {
        roleId: "r-reviewer",
        payload: { user_id: "u-ravi", ig_id: "ig-web" },
      },
      expect.anything(),
    );
  });

  it("refuses an end time in the past and sends a future one as UTC", () => {
    render(
      <AssignRoleDialog
        open
        onOpenChange={vi.fn()}
        role={role()}
        person={ravi}
      />,
    );
    const ends = screen.getByLabelText("Ends (optional)");
    fireEvent.change(ends, { target: { value: "2020-01-01T10:00" } });
    click("Give role");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Pick a time in the future.",
    );
    fireEvent.change(ends, { target: { value: "2099-01-01T10:00" } });
    click("Give role");
    const payload = mocks.assign.mock.calls[0][0].payload;
    expect(payload.user_id).toBe("u-ravi");
    expect(payload.expires_at).toMatch(/^2099-01-01T\d\d:\d\d:\d\d(\.\d+)?Z$/);
  });

  it("asks for a role when none is fixed and offers only givable ones", () => {
    mocks.roles = [
      admins,
      role(),
      role({ id: "r-l", kind: "label" }),
      role({ id: "r-sys", kind: "system" }),
    ];
    render(<AssignRoleDialog open onOpenChange={vi.fn()} person={ravi} />);
    const select = screen.getByRole("combobox", {
      name: "Role",
    }) as HTMLSelectElement;
    expect([...select.options].map((o) => o.value).filter(Boolean)).toEqual([
      "r-reviewer",
    ]);
    click("Give role");
    expect(screen.getByRole("alert")).toHaveTextContent("Pick a role.");
    choose("Role", "r-reviewer");
    click("Give role");
    expect(mocks.assign).toHaveBeenCalledTimes(1);
  });
});

describe("DirectGrantDialog", () => {
  const renderGrant = () =>
    render(<DirectGrantDialog open onOpenChange={vi.fn()} person={ravi} />);

  it("needs a permission and a reason", () => {
    renderGrant();
    click("Give permission");
    expect(screen.getByText("Pick a permission.")).toBeInTheDocument();
    expect(screen.getByText("Say why they need it.")).toBeInTheDocument();
    expect(mocks.give).not.toHaveBeenCalled();
  });

  it("requires a reason even when the rest is filled in", () => {
    renderGrant();
    choose("Permission", "voucher.create");
    fireEvent.change(screen.getByLabelText("Reason"), {
      target: { value: "   " },
    });
    click("Give permission");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Say why they need it.",
    );
    expect(mocks.give).not.toHaveBeenCalled();
  });

  it("gives a sensitive permission everywhere with its reason", () => {
    renderGrant();
    choose("Permission", "voucher.create");
    expect(screen.getByText("Given everywhere only.")).toBeInTheDocument();
    expect(
      (
        screen.getByRole("combobox", {
          name: "How far it reaches",
        }) as HTMLSelectElement
      ).value,
    ).toBe("everywhere");
    fireEvent.change(screen.getByLabelText("Reason"), {
      target: { value: "  Runs the karma drive " },
    });
    click("Give permission");
    expect(mocks.give).toHaveBeenCalledWith(
      {
        permission: "voucher.create",
        scope_rule: "everywhere",
        reason: "Runs the karma drive",
      },
      expect.anything(),
    );
  });

  it("asks for the interest group when the grant reaches one", () => {
    renderGrant();
    choose("Permission", "event.create");
    choose("How far it reaches", "assigned");
    fireEvent.change(screen.getByLabelText("Reason"), {
      target: { value: "Runs a web bootcamp" },
    });
    click("Give permission");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Pick the interest group.",
    );
    choose("Interest group", "ig-web");
    click("Give permission");
    expect(mocks.give).toHaveBeenCalledWith(
      expect.objectContaining({ scope_rule: "assigned", ig_id: "ig-web" }),
      expect.anything(),
    );
  });
});
