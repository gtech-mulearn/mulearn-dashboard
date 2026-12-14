import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api";
import { InlineErrorFallback } from "./InlineErrorFallback";
import { SectionErrorFallback } from "./SectionErrorFallback";

// Backend request ids are "req_" + a UUIDv7 in hex (issue 0019): the first 12 hex digits are the
// millisecond timestamp, and the end is random.
const RID = "req_0193a1b2c3d47e5f8a1b2c3d4e5f6071";
const SAME_PERIOD_RID = "req_0193a1b2c3d47e5f9c8d7e6f5a4b3c2d";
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
  it("shows the end of the request id and copies the whole id", () => {
    render(<InlineErrorFallback error={withId} resetErrorBoundary={vi.fn()} />);

    expect(screen.getByText("…4e5f6071")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Copy request id" }));
    expect(writeText).toHaveBeenCalledWith(RID);
  });

  it("tells apart two requests made close together", () => {
    const { container: first } = render(
      <InlineErrorFallback error={withId} resetErrorBoundary={vi.fn()} />,
    );
    const { container: second } = render(
      <InlineErrorFallback
        error={
          new ApiError(500, "Server error", undefined, {
            requestId: SAME_PERIOD_RID,
          })
        }
        resetErrorBoundary={vi.fn()}
      />,
    );

    // The first 8 characters are "req_" and the same timestamp digits for both.
    expect(RID.slice(0, 8)).toBe(SAME_PERIOD_RID.slice(0, 8));
    expect(within(first).getByText("…4e5f6071")).toBeInTheDocument();
    expect(within(second).getByText("…5a4b3c2d")).toBeInTheDocument();
  });

  it("gives screen readers the whole id, not the shortened one", () => {
    render(<InlineErrorFallback error={withId} resetErrorBoundary={vi.fn()} />);

    expect(screen.getByText("…4e5f6071")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(screen.getByText(RID)).not.toHaveAttribute("aria-hidden");
    expect(screen.getByText(RID)).toHaveClass("sr-only");
  });

  it("shows a short id whole", () => {
    render(
      <InlineErrorFallback
        error={
          new ApiError(500, "Server error", undefined, { requestId: "abc123" })
        }
        resetErrorBoundary={vi.fn()}
      />,
    );

    expect(screen.getByText("Request id: abc123")).toBeInTheDocument();
  });

  it("shows nothing extra without a request id", () => {
    render(
      <InlineErrorFallback error={withoutId} resetErrorBoundary={vi.fn()} />,
    );

    expect(screen.queryByText(/Request id/)).not.toBeInTheDocument();
  });
});
