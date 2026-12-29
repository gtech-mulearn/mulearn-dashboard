import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { GrantsPreview } from "../schemas/access.schema";
import { GrantsPreviewDialog } from "./grants-preview-dialog";

const change: GrantsPreview = {
  added: [{ permission: "event.create", scope_rule: "assigned" }],
  removed: [{ permission: "location.edit", scope_rule: "everywhere" }],
  changed: [
    { permission: "location.view", from: "everywhere", to: "own_zone" },
  ],
  holders: 1,
};

function renderDialog(
  props: Partial<Parameters<typeof GrantsPreviewDialog>[0]>,
) {
  const onSave = vi.fn();
  render(
    <GrantsPreviewDialog
      open
      onOpenChange={vi.fn()}
      roleTitle="Content Reviewer"
      preview={change}
      previewError={null}
      previewing={false}
      saving={false}
      onSave={onSave}
      {...props}
    />,
  );
  return onSave;
}

const saveButton = () => screen.getByRole("button", { name: "Save grants" });

describe("GrantsPreviewDialog", () => {
  it("lists each change with its rule and sends the reason", () => {
    const onSave = renderDialog({});
    expect(screen.getByText(/1\s+person holds this role/)).toBeInTheDocument();
    expect(screen.getByLabelText("Adding")).toBeInTheDocument();
    expect(screen.getByLabelText("Removing")).toBeInTheDocument();
    expect(screen.getByLabelText("Changing")).toBeInTheDocument();
    expect(screen.getByText("· Their interest group")).toBeInTheDocument();
    expect(screen.getByText("· Everywhere → Their zone")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Reason (optional)"), {
      target: { value: "Quarterly review" },
    });
    fireEvent.click(saveButton());
    expect(onSave).toHaveBeenCalledWith("Quarterly review");
  });

  it("won't save when nothing changes", () => {
    renderDialog({
      preview: { added: [], removed: [], changed: [], holders: 4 },
    });
    expect(screen.getByText(/Nothing to save/)).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
  });

  it("won't save a reason over 300 characters", () => {
    renderDialog({});
    fireEvent.change(screen.getByLabelText("Reason (optional)"), {
      target: { value: "x".repeat(301) },
    });
    expect(screen.getByText("At most 300 characters.")).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
  });

  it("waits for the preview and shows its failure", () => {
    const { unmount } = render(
      <GrantsPreviewDialog
        open
        onOpenChange={vi.fn()}
        roleTitle="Content Reviewer"
        preview={undefined}
        previewError={null}
        previewing
        saving={false}
        onSave={vi.fn()}
      />,
    );
    expect(screen.getByText(/Working out what changes/)).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
    unmount();

    renderDialog({
      preview: undefined,
      previewError: new Error("You can't change your own access."),
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "You can't change your own access.",
    );
    expect(saveButton()).toBeDisabled();
  });
});
