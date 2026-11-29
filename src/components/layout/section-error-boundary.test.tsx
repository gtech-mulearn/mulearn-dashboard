import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { errorLogger } from "@/lib/error-handling/error-logging.service";
import { SectionErrorBoundary } from "./section-error-boundary";

function Crash(): never {
  throw new Error("widget crashed");
}

function renderWithClient(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

let logSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  logSpy = vi.spyOn(errorLogger, "logError").mockImplementation(() => {});
  // React reports caught render errors to console.error; keep the output clean.
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("SectionErrorBoundary", () => {
  it("shows a compact fallback for small slots, with a working retry", () => {
    let fail = true;
    function Banner() {
      if (fail) throw new Error("banner crashed");
      return <p>banner</p>;
    }
    renderWithClient(
      <SectionErrorBoundary name="banner" variant="inline">
        <Banner />
      </SectionErrorBoundary>,
    );

    expect(
      screen.queryByText("Section Failed to Load"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Error")).toBeInTheDocument();

    fail = false;
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(screen.getByText("banner")).toBeInTheDocument();
  });

  it("renders its children unchanged when nothing fails", () => {
    const { container } = renderWithClient(
      <SectionErrorBoundary name="healthy">
        <p>healthy widget</p>
      </SectionErrorBoundary>,
    );

    expect(container.innerHTML).toBe("<p>healthy widget</p>");
    expect(logSpy).not.toHaveBeenCalled();
  });

  it("shows the retry state for a throwing widget and keeps its siblings", () => {
    renderWithClient(
      <>
        <SectionErrorBoundary name="broken">
          <Crash />
        </SectionErrorBoundary>
        <SectionErrorBoundary name="sibling">
          <p>sibling widget</p>
        </SectionErrorBoundary>
        <p>rest of the page</p>
      </>,
    );

    expect(screen.getByText("Section Failed to Load")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Retry Loading/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("sibling widget")).toBeInTheDocument();
    expect(screen.getByText("rest of the page")).toBeInTheDocument();
  });

  it("logs the error with the section name", () => {
    renderWithClient(
      <SectionErrorBoundary name="broken">
        <Crash />
      </SectionErrorBoundary>,
    );

    expect(logSpy).toHaveBeenCalledTimes(1);
    const [error, context] = logSpy.mock.calls[0];
    expect((error as Error).message).toBe("widget crashed");
    expect(context).toMatchObject({
      context: "SectionErrorBoundary",
      section: "broken",
    });
  });

  it("retry refetches only the failed widget's data", async () => {
    let failing = true;
    const brokenFn = vi.fn(async () => {
      if (failing) throw new Error("request failed");
      return "broken widget recovered";
    });
    const siblingFn = vi.fn(async () => "sibling loaded");

    function Widget({
      queryKey,
      queryFn,
    }: {
      queryKey: string;
      queryFn: () => Promise<string>;
    }) {
      const { data } = useQuery({
        queryKey: [queryKey],
        queryFn,
        throwOnError: true,
      });
      return <p>{data ?? "loading"}</p>;
    }

    renderWithClient(
      <>
        <SectionErrorBoundary name="broken">
          <Widget queryKey="broken" queryFn={brokenFn} />
        </SectionErrorBoundary>
        <SectionErrorBoundary name="sibling">
          <Widget queryKey="sibling" queryFn={siblingFn} />
        </SectionErrorBoundary>
      </>,
    );

    expect(await screen.findByText("Section Failed to Load")).toBeVisible();
    expect(screen.getByText("sibling loaded")).toBeInTheDocument();
    expect(brokenFn).toHaveBeenCalledTimes(1);
    expect(siblingFn).toHaveBeenCalledTimes(1);

    failing = false;
    fireEvent.click(screen.getByRole("button", { name: /Retry Loading/ }));

    expect(
      await screen.findByText("broken widget recovered"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Section Failed to Load"),
    ).not.toBeInTheDocument();
    expect(brokenFn).toHaveBeenCalledTimes(2);
    expect(siblingFn).toHaveBeenCalledTimes(1);
  });
});
