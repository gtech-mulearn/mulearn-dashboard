import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/errors";

const mocks = vi.hoisted(() => ({
  search: new URLSearchParams(),
  connectDiscord: vi.fn(),
  startDiscordConnect: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => mocks.search,
}));

vi.mock("sonner", () => ({
  toast: { error: mocks.toastError, success: vi.fn() },
}));

vi.mock("@/features/auth", () => ({
  useUserInfo: () => ({
    data: { muid: "asha@mulearn", exist_in_guild: false },
    isLoading: false,
    refetch: vi.fn(),
  }),
}));

vi.mock("@/features/connect/api/connect.api", () => ({
  connectDiscord: mocks.connectDiscord,
  startDiscordConnect: mocks.startDiscordConnect,
}));

import { ConnectDiscordClient } from "./connect-discord-client";

function renderPage(query: string) {
  mocks.search = new URLSearchParams(query);
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <ConnectDiscordClient />
    </QueryClientProvider>,
  );
}

describe("ConnectDiscordClient", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends Discord's code and the signed state back", async () => {
    mocks.connectDiscord.mockResolvedValue(undefined);
    renderPage("code=CODE-1&state=STATE-1");
    await waitFor(() =>
      expect(mocks.connectDiscord).toHaveBeenCalledWith("CODE-1", "STATE-1"),
    );
    expect(mocks.connectDiscord).toHaveBeenCalledTimes(1);
  });

  it("sends an empty state when Discord returned none, so the backend refuses it", async () => {
    mocks.connectDiscord.mockResolvedValue(undefined);
    renderPage("code=CODE-1");
    await waitFor(() =>
      expect(mocks.connectDiscord).toHaveBeenCalledWith("CODE-1", ""),
    );
  });

  it("asks the backend for the authorize URL when Join Community is pressed", async () => {
    // The URL is not on this page's origin, so jsdom only logs the
    // navigation; the request is what matters here.
    mocks.startDiscordConnect.mockResolvedValue(
      "https://discord.com/oauth2/authorize?state=s",
    );
    renderPage("");
    fireEvent.click(screen.getByRole("button", { name: /Join Community/ }));
    await waitFor(() =>
      expect(mocks.startDiscordConnect).toHaveBeenCalledTimes(1),
    );
    expect(mocks.connectDiscord).not.toHaveBeenCalled();
  });

  it("shows the backend's message when the URL cannot be had", async () => {
    mocks.startDiscordConnect.mockRejectedValue(
      new ApiError(
        503,
        "Discord is temporarily unavailable. Please try again.",
        {
          hasError: true,
          statusCode: 503,
          message: {
            general: ["Discord is temporarily unavailable. Please try again."],
          },
        },
      ),
    );
    renderPage("");
    fireEvent.click(screen.getByRole("button", { name: /Join Community/ }));
    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith(
        "Discord is temporarily unavailable. Please try again.",
      ),
    );
  });
});
