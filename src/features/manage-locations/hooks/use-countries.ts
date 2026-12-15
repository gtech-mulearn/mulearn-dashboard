import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiResponseError } from "@/hooks/use-get-error";
import {
  addCountry,
  deleteCountry,
  fetchCountryList,
  fetchLocation,
  updateCountry,
} from "../api/locations.api";
import type { UpdateCountryInput } from "../schema";
import type { LocationParams } from "../types";
import { locationQueryKeys } from "./query-keys";

export function useCountries(params: LocationParams) {
  return useQuery({
    queryKey: locationQueryKeys.countryList(params),
    queryFn: () => fetchLocation(params),
    placeholderData: (previousData) => previousData,
    enabled: params.enabled ?? true,
  });
}

export const useCountryDropdown = (enabled = false) => {
  return useQuery({
    queryKey: locationQueryKeys.countryDropdown(),
    queryFn: fetchCountryList,
    enabled,
    refetchOnWindowFocus: false,
  });
};

export const useAddCountry = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: addCountry,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: locationQueryKeys.countries(),
        exact: false,
      });
      queryClient.invalidateQueries({
        queryKey: locationQueryKeys.countryDropdown(),
        exact: false,
      });
      toast.success("Country added successfully");
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, { fallback: "Failed to add country" }),
      );
    },
  });
};

export const useUpdateCountry = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateCountryInput) => updateCountry(data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: locationQueryKeys.countries(),
        exact: false,
      });
      queryClient.invalidateQueries({
        queryKey: locationQueryKeys.countryDropdown(),
        exact: false,
      });
      toast.success("Country updated successfully");
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, { fallback: "Failed to update country" }),
      );
    },
  });
};

export const useDeleteCountry = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteCountry,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: locationQueryKeys.countries(),
        exact: false,
      });
      queryClient.invalidateQueries({
        queryKey: locationQueryKeys.countryDropdown(),
        exact: false,
      });
      toast.success("Country deleted successfully");
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, { fallback: "Failed to delete country" }),
      );
    },
  });
};
