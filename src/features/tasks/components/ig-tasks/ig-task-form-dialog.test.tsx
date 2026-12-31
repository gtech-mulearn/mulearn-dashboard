import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  IgTaskItem,
  IgTaskReferenceData,
} from "../../schemas/ig-tasks.schema";

const useIgTaskReferencesMock = vi.fn();
const useIgTaskDetailMock = vi.fn();
const createMock = vi.fn();
const updateMock = vi.fn();

vi.mock("../../hooks/use-ig-tasks", () => ({
  useIgTaskReferences: (...args: unknown[]) => useIgTaskReferencesMock(...args),
  useIgTaskDetail: (...args: unknown[]) => useIgTaskDetailMock(...args),
  useCreateIgTask: () => ({ mutateAsync: createMock, isPending: false }),
  useUpdateIgTask: () => ({ mutateAsync: updateMock, isPending: false }),
}));

import { IgTaskFormDialog } from "./ig-task-form-dialog";

const loadedRefs: IgTaskReferenceData = {
  igs: [{ id: "ig-1", name: "Web Development", code: "WEBDEV" }],
  types: [{ id: "type-1", title: "Challenge" }],
  levels: [{ id: "lvl-1", name: "Level 4" }],
  channels: [{ id: "ch-1", name: "web-development" }],
  skills: [{ id: "skill-1", name: "React" }],
};

const baseTask: IgTaskItem = {
  id: "task-1",
  title: "Initial Task Title",
  hashtag: "#webdev-init",
  description: "Initial description",
  karma: 100,
  active: false,
  variable_karma: false,
  usage_count: 1,
  ig: "Web Development",
  ig_id: "ig-1",
  type: "Challenge",
  level: "Level 4",
  channel: "web-development",
  discord_link: null,
  approval_status: "pending",
  skills: [{ id: "skill-1", name: "React", code: "REACT" }],
};

describe("IgTaskFormDialog draft preservation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("keeps create-mode drafts when references finish loading", () => {
    useIgTaskReferencesMock.mockReturnValue({
      data: undefined,
      isLoading: true,
    });
    useIgTaskDetailMock.mockReturnValue({ data: undefined, isLoading: false });

    const { rerender } = render(
      <IgTaskFormDialog open onOpenChange={vi.fn()} />,
    );

    const titleInput = screen.getByLabelText("Title *") as HTMLInputElement;
    fireEvent.change(titleInput, { target: { value: "My Draft Title" } });
    expect(titleInput.value).toBe("My Draft Title");

    // Re-render while still loading (previously recreated leadIgs=[] and wiped draft)
    rerender(<IgTaskFormDialog open onOpenChange={vi.fn()} />);
    expect(titleInput.value).toBe("My Draft Title");

    // References finish loading
    useIgTaskReferencesMock.mockReturnValue({
      data: loadedRefs,
      isLoading: false,
    });
    rerender(<IgTaskFormDialog open onOpenChange={vi.fn()} />);
    expect(titleInput.value).toBe("My Draft Title");
  });

  it("keeps edit-mode drafts when task detail or references refetch", () => {
    useIgTaskReferencesMock.mockReturnValue({
      data: loadedRefs,
      isLoading: false,
    });
    useIgTaskDetailMock.mockReturnValue({ data: baseTask, isLoading: false });

    const { rerender } = render(
      <IgTaskFormDialog open onOpenChange={vi.fn()} task={baseTask} />,
    );

    const titleInput = screen.getByLabelText("Title *") as HTMLInputElement;
    expect(titleInput.value).toBe("Initial Task Title");

    fireEvent.change(titleInput, { target: { value: "Edited Unsaved Title" } });
    expect(titleInput.value).toBe("Edited Unsaved Title");

    // Simulate background refetch returning fresh objects for both detail and refs
    useIgTaskReferencesMock.mockReturnValue({
      data: { ...loadedRefs, igs: [...loadedRefs.igs] },
      isLoading: false,
    });
    useIgTaskDetailMock.mockReturnValue({
      data: { ...baseTask, title: "Refetched Server Title" },
      isLoading: false,
    });

    rerender(<IgTaskFormDialog open onOpenChange={vi.fn()} task={baseTask} />);
    expect(titleInput.value).toBe("Edited Unsaved Title");
  });

  it("re-initializes cleanly after closing and reopening", () => {
    useIgTaskReferencesMock.mockReturnValue({
      data: loadedRefs,
      isLoading: false,
    });
    useIgTaskDetailMock.mockReturnValue({ data: baseTask, isLoading: false });

    const { rerender } = render(
      <IgTaskFormDialog open onOpenChange={vi.fn()} task={baseTask} />,
    );

    const titleInput = screen.getByLabelText("Title *") as HTMLInputElement;
    fireEvent.change(titleInput, { target: { value: "Discarded Draft" } });
    expect(titleInput.value).toBe("Discarded Draft");

    rerender(
      <IgTaskFormDialog open={false} onOpenChange={vi.fn()} task={baseTask} />,
    );
    rerender(<IgTaskFormDialog open onOpenChange={vi.fn()} task={baseTask} />);

    expect((screen.getByLabelText("Title *") as HTMLInputElement).value).toBe(
      "Initial Task Title",
    );
  });

  it("omits untouched level/channel fields when editing only the title after a dropdown failure", async () => {
    updateMock.mockResolvedValue({});
    useIgTaskReferencesMock.mockReturnValue({
      // Simulate levels and channels requests failing (fetchTaskDropdown returns [])
      data: {
        ...loadedRefs,
        levels: [],
        channels: [],
      },
      isLoading: false,
    });
    useIgTaskDetailMock.mockReturnValue({ data: baseTask, isLoading: false });

    const onOpenChange = vi.fn();
    render(
      <IgTaskFormDialog open onOpenChange={onOpenChange} task={baseTask} />,
    );

    const titleInput = screen.getByLabelText("Title *") as HTMLInputElement;
    expect(titleInput.value).toBe("Initial Task Title");

    fireEvent.change(titleInput, { target: { value: "Renamed Task Title" } });
    fireEvent.click(screen.getByRole("button", { name: "Update & Resubmit" }));

    await waitFor(() =>
      expect(updateMock).toHaveBeenCalledWith({
        taskId: "task-1",
        data: { title: "Renamed Task Title" },
      }),
    );
    const sentPayload = updateMock.mock.calls[0][0].data;
    expect("level" in sentPayload).toBe(false);
    expect("channel" in sentPayload).toBe(false);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
