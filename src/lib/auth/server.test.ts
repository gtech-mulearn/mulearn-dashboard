import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  refreshToken: "refresh" as string | undefined,
  user: null as unknown,
  error: undefined as unknown,
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT ${url}`);
  }),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "refreshToken" && mocks.refreshToken
        ? { value: mocks.refreshToken }
        : undefined,
  }),
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("../../api/server", () => ({
  serverApiClient: {
    get: async () => {
      if (mocks.error !== undefined) throw mocks.error;
      return mocks.user;
    },
  },
}));

import { ApiError } from "../../api/errors";
import { CAPABILITIES } from "./capabilities";
import { ROLES } from "./roles";
import {
  getServerUser,
  hasCapability,
  requireAuth,
  requireCapability,
  type ServerUser,
} from "./server";

const PUSH = CAPABILITIES.PUSH_NOTIFICATIONS;

function makeUser(roles: string[], dynamic_type: string[] = []): ServerUser {
  return {
    muid: "user@mulearn",
    full_name: "Test User",
    email: "user@example.com",
    roles,
    dynamic_type,
    profile_pic: null,
    exist_in_guild: false,
    user_domains: [],
    user_endgoals: [],
  };
}

describe("hasCapability", () => {
  it("lets Admins in without a grant", () => {
    expect(hasCapability(makeUser([ROLES.ADMIN]), PUSH)).toBe(true);
  });

  it("lets a user granted the capability in, whatever their roles", () => {
    expect(hasCapability(makeUser([ROLES.STUDENT], [PUSH]), PUSH)).toBe(true);
  });

  it("keeps out a user without the grant, even a Fellow", () => {
    expect(hasCapability(makeUser([ROLES.FELLOW]), PUSH)).toBe(false);
    expect(hasCapability(makeUser([ROLES.STUDENT], ["Other"]), PUSH)).toBe(
      false,
    );
  });

  it("denies, without throwing, when the response has no dynamic_type", () => {
    const { dynamic_type: _omit, ...user } = makeUser([ROLES.STUDENT]);
    expect(hasCapability(user, PUSH)).toBe(false);
  });

  it("needs the grant for Admins too when allowAdmin is false", () => {
    expect(
      hasCapability(makeUser([ROLES.ADMIN]), PUSH, { allowAdmin: false }),
    ).toBe(false);
    expect(
      hasCapability(makeUser([ROLES.ADMIN], [PUSH]), PUSH, {
        allowAdmin: false,
      }),
    ).toBe(true);
  });
});

describe("requireCapability", () => {
  beforeEach(() => {
    mocks.refreshToken = "refresh";
    mocks.redirect.mockClear();
  });

  it("returns the user when they hold the capability", async () => {
    const user = makeUser([ROLES.STUDENT], [PUSH]);
    mocks.user = user;
    await expect(requireCapability(PUSH)).resolves.toEqual(user);
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("returns an Admin without a grant", async () => {
    mocks.user = makeUser([ROLES.ADMIN]);
    await expect(requireCapability(PUSH)).resolves.toMatchObject({
      roles: [ROLES.ADMIN],
    });
  });

  it("sends a user without the capability back to the dashboard", async () => {
    mocks.user = makeUser([ROLES.FELLOW]);
    await expect(requireCapability(PUSH)).rejects.toThrow(
      "REDIRECT /dashboard?unauthorized=true",
    );
  });

  it("sends an Admin without a grant back when allowAdmin is false", async () => {
    mocks.user = makeUser([ROLES.ADMIN]);
    await expect(
      requireCapability(PUSH, { allowAdmin: false }),
    ).rejects.toThrow("REDIRECT /dashboard?unauthorized=true");
  });

  it("sends a signed-out visitor to the login page", async () => {
    mocks.refreshToken = undefined;
    await expect(requireCapability(PUSH)).rejects.toThrow("REDIRECT /login");
  });
});

describe("getServerUser (issue 0042)", () => {
  beforeEach(() => {
    mocks.refreshToken = "refresh";
    mocks.user = makeUser([ROLES.STUDENT]);
    mocks.error = undefined;
    mocks.redirect.mockClear();
  });

  it("is null without a refresh token", async () => {
    mocks.refreshToken = undefined;
    await expect(getServerUser()).resolves.toBeNull();
  });

  it.each([
    401, 403,
  ])("is null when the backend says the session is invalid (%s)", async (status) => {
    mocks.error = new ApiError(status, "Session expired");
    await expect(getServerUser()).resolves.toBeNull();
  });

  it("throws a refresh that couldn't be done, instead of signing the user out", async () => {
    mocks.error = new ApiError(503, "Couldn't renew", undefined, {
      kind: "unavailable",
    });
    await expect(getServerUser()).rejects.toMatchObject({
      status: 503,
      kind: "unavailable",
    });
    await expect(requireAuth()).rejects.toMatchObject({ kind: "unavailable" });
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("throws a backend error, such as a 502", async () => {
    mocks.error = new ApiError(502, "Bad gateway");
    await expect(getServerUser()).rejects.toMatchObject({ status: 502 });
  });

  it("turns a network failure into kind unavailable", async () => {
    mocks.error = new TypeError("fetch failed");
    await expect(getServerUser()).rejects.toMatchObject({
      status: 503,
      kind: "unavailable",
      endpoint: "/api/v1/dashboard/user/info/",
    });
  });

  it("lets other errors through unchanged, such as Next's own signals", async () => {
    const signal = new Error("NEXT_REDIRECT");
    mocks.error = signal;
    await expect(getServerUser()).rejects.toBe(signal);
  });
});
