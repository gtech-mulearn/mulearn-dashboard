import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppVersionSettings } from "../schemas";

const mocks = vi.hoisted(() => ({
  mutate: vi.fn(),
  refetch: vi.fn(),
  query: {
    isError: false,
    error: null as unknown,
    data: null as AppVersionSettings | null,
  },
}));

const saved: AppVersionSettings = {
  android: {
    min_version: "1.2.0",
    latest_version: "1.3.0",
    store_url: "https://play.google.com/store/apps/details?id=org.mulearn.app",
  },
  ios: { min_version: "", latest_version: "1.3.0", store_url: "" },
};

vi.mock("../hooks", () => ({
  useAppVersionSettings: () => ({
    isLoading: false,
    isError: mocks.query.isError,
    error: mocks.query.error,
    refetch: mocks.refetch,
    data: mocks.query.isError ? undefined : (mocks.query.data ?? saved),
  }),
  useSaveAppVersionSettings: () => ({ isPending: false, mutate: mocks.mutate }),
}));

import { AppVersionItem } from "./app-version-item";

const field = (name: string) => screen.getByLabelText(name);
const type = (name: string, value: string) =>
  fireEvent.change(field(name), { target: { value } });
const saveButton = () => screen.getByRole("button", { name: "Save" });

describe("AppVersionItem", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.query.isError = false;
    mocks.query.error = null;
    mocks.query.data = null;
  });

  it("shows the saved values for each platform", () => {
    render(<AppVersionItem />);
    expect(field("Android latest version")).toHaveValue("1.3.0");
    expect(field("Android minimum version")).toHaveValue("1.2.0");
    expect(field("Android store link")).toHaveValue(saved.android.store_url);
    expect(field("iOS latest version")).toHaveValue("1.3.0");
    expect(field("iOS minimum version")).toHaveValue("");
    expect(field("iOS store link")).toHaveValue("");
    expect(saveButton()).toBeDisabled();
  });

  it("explains each field once", () => {
    render(<AppVersionItem />);
    expect(
      screen.getAllByText(
        "People on an older version see a dismissible “Update available”.",
      ),
    ).toHaveLength(1);
    expect(
      screen.getByText("Where the Update button takes people."),
    ).toBeInTheDocument();
  });

  it("saves both platforms in the backend's shape", async () => {
    render(<AppVersionItem />);
    type("iOS latest version", " 1.4.0 ");
    type("iOS store link", "https://apps.apple.com/app/id123");
    fireEvent.click(saveButton());
    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    expect(mocks.mutate.mock.calls[0][0]).toEqual({
      android: saved.android,
      ios: {
        min_version: "",
        latest_version: "1.4.0",
        store_url: "https://apps.apple.com/app/id123",
      },
    });
  });

  it("does not save a minimum above the latest version", async () => {
    render(<AppVersionItem />);
    type("Android minimum version", "1.10.0");
    fireEvent.click(saveButton());
    expect(
      await screen.findByText("Minimum can't be above the latest version."),
    ).toBeVisible();
    expect(field("Android minimum version")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it("does not save a malformed version or store link", async () => {
    render(<AppVersionItem />);
    type("iOS latest version", "1.4");
    type("iOS store link", "apps.apple.com/app/id123");
    fireEvent.click(saveButton());
    expect(
      await screen.findByText("Use MAJOR.MINOR.PATCH, like 1.4.0."),
    ).toBeVisible();
    expect(
      screen.getByText("Use a full link starting with https://."),
    ).toBeVisible();
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it("takes the saved values as the new baseline", async () => {
    mocks.mutate.mockImplementation(
      (
        values: AppVersionSettings,
        options: { onSuccess: (v: unknown) => void },
      ) => options.onSuccess(values),
    );
    render(<AppVersionItem />);
    type("iOS minimum version", "1.0.0");
    fireEvent.click(saveButton());
    await waitFor(() => expect(saveButton()).toBeDisabled());
    expect(field("iOS minimum version")).toHaveValue("1.0.0");
  });

  it("discards unsaved edits", () => {
    render(<AppVersionItem />);
    type("Android latest version", "9.9.9");
    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(field("Android latest version")).toHaveValue("1.3.0");
    expect(saveButton()).toBeDisabled();
  });

  describe("when fresh settings arrive", () => {
    // Another admin raised Android's latest and set iOS's minimum.
    const fresh: AppVersionSettings = {
      android: { ...saved.android, latest_version: "1.5.0" },
      ios: { min_version: "1.1.0", latest_version: "1.5.0", store_url: "" },
    };

    function renderThenRefetch(edit?: () => void) {
      const { rerender } = render(<AppVersionItem />);
      edit?.();
      mocks.query.data = fresh;
      rerender(<AppVersionItem />);
    }

    it("shows them when nothing is edited", () => {
      renderThenRefetch();
      expect(field("Android latest version")).toHaveValue("1.5.0");
      expect(field("iOS minimum version")).toHaveValue("1.1.0");
      expect(field("iOS latest version")).toHaveValue("1.5.0");
      expect(saveButton()).toBeDisabled();
    });

    it("keeps unsaved edits and takes every other field from them", async () => {
      renderThenRefetch(() => type("iOS minimum version", "1.0.0"));
      expect(field("iOS minimum version")).toHaveValue("1.0.0");
      expect(field("Android latest version")).toHaveValue("1.5.0");
      fireEvent.click(saveButton());
      await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
      expect(mocks.mutate.mock.calls[0][0]).toEqual({
        android: fresh.android,
        ios: { ...fresh.ios, min_version: "1.0.0" },
      });
    });

    it("discards back to them", () => {
      renderThenRefetch(() => type("Android latest version", "9.9.9"));
      fireEvent.click(screen.getByRole("button", { name: "Discard" }));
      expect(field("Android latest version")).toHaveValue("1.5.0");
      expect(field("iOS minimum version")).toHaveValue("1.1.0");
      expect(saveButton()).toBeDisabled();
    });
  });

  it("shows the backend's message when loading fails", () => {
    mocks.query.isError = true;
    mocks.query.error = new Error("You do not have the required role.");
    render(<AppVersionItem />);
    expect(screen.getByText("Couldn't load the app versions.")).toBeVisible();
    expect(
      screen.getByText("You do not have the required role."),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(mocks.refetch).toHaveBeenCalled();
  });
});
