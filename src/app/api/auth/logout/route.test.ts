import { beforeEach, describe, expect, it, vi } from "vitest";

const cookieStore = {
  get: vi.fn(),
  set: vi.fn(),
  delete: vi.fn(),
};
vi.mock("next/headers", () => ({
  cookies: () => Promise.resolve(cookieStore),
}));

const backendPost = vi.fn();
vi.mock("@/api/server", () => ({
  publicServerClient: { post: (...args: unknown[]) => backendPost(...args) },
}));

const clearWhatsNewCookie = vi.fn();
vi.mock("@/app/(dashboard)/whats-new-actions", () => ({
  clearWhatsNewCookie: () => clearWhatsNewCookie(),
}));
const clearTourCookie = vi.fn();
vi.mock("@/features/tour", () => ({
  clearTourCookie: () => clearTourCookie(),
}));

const { POST } = await import("./route");

const lax = { secure: false, sameSite: "lax", path: "/" };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("logout route", () => {
  it("revokes the refresh token, then deletes every token cookie with its set-time path and flags", async () => {
    cookieStore.get.mockReturnValue({ value: "refresh-token" });

    const res = await POST();

    expect(res.status).toBe(200);
    expect(backendPost).toHaveBeenCalledWith(
      "/api/v1/auth/logout/",
      { refreshToken: "refresh-token" },
      expect.anything(),
    );
    expect(cookieStore.delete.mock.calls).toEqual([
      [{ name: "accessToken", ...lax }],
      [{ name: "refreshToken", ...lax }],
      [{ name: "isAuthenticated", ...lax }],
      [{ name: "tempToken", ...lax }],
    ]);
    expect(cookieStore.set).not.toHaveBeenCalled();
    expect(clearWhatsNewCookie).toHaveBeenCalled();
    expect(clearTourCookie).toHaveBeenCalled();
  });

  it("still deletes every token cookie when the backend call fails", async () => {
    cookieStore.get.mockReturnValue({ value: "refresh-token" });
    backendPost.mockRejectedValue(new Error("down"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    await POST();

    expect(cookieStore.delete).toHaveBeenCalledTimes(4);
  });

  it("deletes every token cookie without a backend call when there is no refresh token", async () => {
    cookieStore.get.mockReturnValue(undefined);

    await POST();

    expect(backendPost).not.toHaveBeenCalled();
    expect(cookieStore.delete).toHaveBeenCalledTimes(4);
  });
});
