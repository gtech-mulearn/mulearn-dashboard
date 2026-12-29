import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ fetchMyAccess: vi.fn() }));
vi.mock("../api/access.api", async (importActual) => ({
  ...(await importActual<typeof import("../api/access.api")>()),
  fetchMyAccess: api.fetchMyAccess,
}));

import { accessKeys } from "./query-keys";
import { invalidateAccess } from "./use-access-mutations";
import { useCanEdit } from "./use-access-queries";

function wrapper(client: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

describe("accessKeys", () => {
  it("nests every read under the feature, people under their role", () => {
    expect(accessKeys.role("r-1")).toEqual(["access-control", "roles", "r-1"]);
    expect(accessKeys.rolePeople("r-1")).toEqual([
      "access-control",
      "roles",
      "r-1",
      "people",
    ]);
    expect(accessKeys.audit({ pageIndex: 1, perPage: 20 })[1]).toBe("audit");
  });
});

describe("invalidateAccess", () => {
  it("marks every access read stale except the catalogue", async () => {
    const client = new QueryClient();
    client.setQueryData(accessKeys.catalogue(), {});
    client.setQueryData(accessKeys.roles(), []);
    client.setQueryData(accessKeys.person("u-1"), {});
    client.setQueryData(["other-feature"], 1);

    await invalidateAccess(client);

    const stale = (key: readonly unknown[]) =>
      client.getQueryState(key)?.isInvalidated;
    expect(stale(accessKeys.catalogue())).toBe(false);
    expect(stale(accessKeys.roles())).toBe(true);
    expect(stale(accessKeys.person("u-1"))).toBe(true);
    expect(stale(["other-feature"])).toBe(false);
  });
});

describe("useCanEdit", () => {
  it.each([
    [[{ name: "access.edit", scope: "everywhere" }], true],
    [[{ name: "access.view", scope: "everywhere" }], false],
    [[{ name: "access.edit", scope: { igs: ["ig-web"] } }], false],
    [[], false],
  ])("for %j is %s", async (permissions, want) => {
    api.fetchMyAccess.mockResolvedValue({ permissions });
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const { result } = renderHook(() => useCanEdit(), {
      wrapper: wrapper(client),
    });
    await waitFor(() =>
      expect(client.getQueryState(accessKeys.me())?.status).toBe("success"),
    );
    expect(result.current).toBe(want);
  });

  it("is false while unknown or when /me/access fails", async () => {
    api.fetchMyAccess.mockRejectedValue(new Error("down"));
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const { result } = renderHook(() => useCanEdit(), {
      wrapper: wrapper(client),
    });
    expect(result.current).toBe(false);
    await waitFor(() =>
      expect(client.getQueryState(accessKeys.me())?.status).toBe("error"),
    );
    expect(result.current).toBe(false);
  });
});
