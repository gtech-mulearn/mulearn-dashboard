import type { LocationParams } from "../types";

/**
 * Location query keys (issue 0036).
 *
 * Each key is the array the hooks used before this factory, so cached data and invalidations
 * still match. A list's prefix key (`countries()`) invalidates every page and filter of it.
 */
export const locationQueryKeys = {
  countries: () => ["countries"] as const,
  countryList: (params: LocationParams) => ["countries", params] as const,
  countryDropdown: () => ["country-dropdown"] as const,

  states: () => ["states"] as const,
  stateList: (params: LocationParams) => ["states", params] as const,
  stateDropdown: () => ["state-dropdown"] as const,

  zones: () => ["zones"] as const,
  zoneList: (params: LocationParams) => ["zones", params] as const,
  zoneDropdown: () => ["zone-dropdown"] as const,

  districts: () => ["districts"] as const,
  districtList: (params: LocationParams) => ["districts", params] as const,
};
