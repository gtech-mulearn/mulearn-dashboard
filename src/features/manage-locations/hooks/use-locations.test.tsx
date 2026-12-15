import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  updateCountry: vi.fn(),
  updateState: vi.fn(),
  updateZone: vi.fn(),
  updateDistrict: vi.fn(),
  toast: { error: vi.fn(), success: vi.fn() },
}));

vi.mock("../api/locations.api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api/locations.api")>()),
  updateCountry: mocks.updateCountry,
  updateState: mocks.updateState,
  updateZone: mocks.updateZone,
  updateDistrict: mocks.updateDistrict,
}));
vi.mock("sonner", () => ({ toast: mocks.toast }));

import type { LocationParams } from "../types";
import { locationQueryKeys } from "./query-keys";
import { useUpdateCountry } from "./use-countries";
import { useUpdateDistrict } from "./use-district";
import { useUpdateState } from "./use-states";
import { useUpdateZone } from "./use-zone";

const firstPage: LocationParams = { page: 1, perPage: 10 };
const searched: LocationParams = { page: 2, perPage: 10, search: "ker" };

function seededClient() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  for (const key of [
    locationQueryKeys.countryList(firstPage),
    locationQueryKeys.countryList(searched),
    locationQueryKeys.countryDropdown(),
    locationQueryKeys.stateList(firstPage),
    locationQueryKeys.stateDropdown(),
    locationQueryKeys.zoneList(firstPage),
    locationQueryKeys.zoneDropdown(),
    locationQueryKeys.districtList(firstPage),
  ]) {
    client.setQueryData(key, { cached: true });
  }
  return client;
}

function invalidated(client: QueryClient, key: readonly unknown[]) {
  return client.getQueryState(key)?.isInvalidated ?? false;
}

function run<T>(useHook: () => { mutate: (input: T) => void }, input: T) {
  const client = seededClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(useHook, { wrapper });
  result.current.mutate(input);
  return client;
}

describe("location query keys", () => {
  it("are the arrays the hooks used before the factory, so cached data still matches", () => {
    expect(locationQueryKeys.countryList(firstPage)).toEqual([
      "countries",
      firstPage,
    ]);
    expect(locationQueryKeys.countryDropdown()).toEqual(["country-dropdown"]);
    expect(locationQueryKeys.stateList(firstPage)).toEqual([
      "states",
      firstPage,
    ]);
    expect(locationQueryKeys.stateDropdown()).toEqual(["state-dropdown"]);
    expect(locationQueryKeys.zoneList(firstPage)).toEqual(["zones", firstPage]);
    expect(locationQueryKeys.zoneDropdown()).toEqual(["zone-dropdown"]);
    expect(locationQueryKeys.districtList(firstPage)).toEqual([
      "districts",
      firstPage,
    ]);
  });
});

describe("editing a location refreshes the lists that show it", () => {
  beforeEach(() => vi.clearAllMocks());

  it("a country: every country list page and the country dropdown", async () => {
    mocks.updateCountry.mockResolvedValueOnce({});
    const client = run(useUpdateCountry, {
      id: "c1",
      name: "India",
      code: "IN",
    } as never);
    await waitFor(() =>
      expect(mocks.toast.success).toHaveBeenCalledWith(
        "Country updated successfully",
      ),
    );
    expect(invalidated(client, ["countries", firstPage])).toBe(true);
    expect(invalidated(client, ["countries", searched])).toBe(true);
    expect(invalidated(client, ["country-dropdown"])).toBe(true);
    expect(invalidated(client, ["states", firstPage])).toBe(false);
  });

  it("a state: the state lists and the state dropdown", async () => {
    mocks.updateState.mockResolvedValueOnce({});
    const client = run(useUpdateState, { id: "s1", name: "Kerala" } as never);
    await waitFor(() =>
      expect(mocks.toast.success).toHaveBeenCalledWith(
        "State updated successfully",
      ),
    );
    expect(invalidated(client, ["states", firstPage])).toBe(true);
    expect(invalidated(client, ["state-dropdown"])).toBe(true);
    expect(invalidated(client, ["countries", firstPage])).toBe(false);
  });

  it("a zone: the zone lists and the zone dropdown", async () => {
    mocks.updateZone.mockResolvedValueOnce({});
    const client = run(useUpdateZone, { id: "z1", name: "North" } as never);
    await waitFor(() =>
      expect(mocks.toast.success).toHaveBeenCalledWith(
        "Zone updated successfully",
      ),
    );
    expect(invalidated(client, ["zones", firstPage])).toBe(true);
    expect(invalidated(client, ["zone-dropdown"])).toBe(true);
    expect(invalidated(client, ["districts", firstPage])).toBe(false);
  });

  it("a district: the district lists", async () => {
    mocks.updateDistrict.mockResolvedValueOnce({});
    const client = run(useUpdateDistrict, {
      id: "d1",
      name: "Kochi",
    } as never);
    await waitFor(() =>
      expect(mocks.toast.success).toHaveBeenCalledWith(
        "District updated successfully",
      ),
    );
    expect(invalidated(client, ["districts", firstPage])).toBe(true);
    expect(invalidated(client, ["zones", firstPage])).toBe(false);
  });
});
