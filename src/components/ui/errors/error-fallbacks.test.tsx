import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api";
import { InlineErrorFallback } from "./InlineErrorFallback";
import { SectionErrorFallback } from "./SectionErrorFallback";

const RID = "8f14e45f-ceea-4e1d-9d3c-5d6c7f6e1a2b";
const withId = new ApiError(500, "Server error", undefined, { requestId: RID });
const withoutId = new ApiError(500, "Server error");

let writeText: ReturnType<typeof vi.fn>;

beforeEach(() => {
  writeText = vi.fn().mockResolvedValue(undefined);
  Object.assign(navigator, { clipboard: { writeText } });
});

describe("SectionErrorFallback", () => {
  it("shows the request id under the message and copies it", () => {
    render(
      <SectionErrorFallback error={withId} resetErrorBoundary={vi.fn()} />,
    );

    expect(screen.getByText(`Request id: ${RID}`)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Copy request id" }));
    expect(writeText).toHaveBeenCalledWith(RID);
  });

  it("shows nothing extra without a request id", () => {
    render(
      <SectionErrorFallback error={withoutId} resetErrorBoundary={vi.fn()} />,
    );

    expect(screen.queryByText(/Request id/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Copy request id" }),
    ).not.toBeInTheDocument();
  });

  it("shows nothing extra for an error that isn't an ApiError", () => {
    render(
      <SectionErrorFallback
        error={new Error("render crash")}
        resetErrorBoundary={vi.fn()}
      />,
    );

    expect(screen.queryByText(/Request id/)).not.toBeInTheDocument();
  });

  it("still retries", () => {
    const reset = vi.fn();
    render(<SectionErrorFallback error={withId} resetErrorBoundary={reset} />);

    fireEvent.click(screen.getByRole("button", { name: /Retry Loading/ }));
    expect(reset).toHaveBeenCalledTimes(1);
  });
});

describe("InlineErrorFallback", () => {
  it("shows the request id and copies the whole id", () => {
    render(<InlineErrorFallback error={withId} resetErrorBoundary={vi.fn()} />);

    expect(screen.getByText(/Request id: 8f14e45f/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Copy request id" }));
    expect(writeText).toHaveBeenCalledWith(RID);
  });

  it("shows nothing extra without a request id", () => {
    render(
      <InlineErrorFallback error={withoutId} resetErrorBoundary={vi.fn()} />,
    );

    expect(screen.queryByText(/Request id/)).not.toBeInTheDocument();
  });
});
