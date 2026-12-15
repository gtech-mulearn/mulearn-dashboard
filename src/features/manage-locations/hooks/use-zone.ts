import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiResponseError } from "@/hooks/use-get-error";
import {
  addZone,
  deleteZone,
  fetchZoneList,
  fetchZones,
  updateZone,
} from "../api/locations.api";
import type { UpdateZoneInput } from "../schema";
import type { LocationParams } from "../types";
import { locationQueryKeys } from "./query-keys";

export const useZones = (params: LocationParams) => {
  return useQuery({
    queryKey: locationQueryKeys.zoneList(params),
    queryFn: () => fetchZones(params),
    placeholderData: (previousData) => previousData,
    enabled: params.enabled ?? true,
  });
};

export const useZoneDropdown = (enabled = false) => {
  return useQuery({
    queryKey: locationQueryKeys.zoneDropdown(),
    queryFn: fetchZoneList,
    enabled,
    refetchOnWindowFocus: false,
  });
};

export const useAddZone = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: addZone,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: locationQueryKeys.zones() });
      queryClient.invalidateQueries({
        queryKey: locationQueryKeys.zoneDropdown(),
      });
      toast.success("Zone added successfully");
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, { fallback: "Failed to add zone" }),
      );
    },
  });
};

export const useUpdateZone = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateZoneInput) => updateZone(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: locationQueryKeys.zones() });
      queryClient.invalidateQueries({
        queryKey: locationQueryKeys.zoneDropdown(),
      });
      toast.success("Zone updated successfully");
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, { fallback: "Failed to update zone" }),
      );
    },
  });
};

export const useDeleteZone = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteZone,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: locationQueryKeys.zones() });
      queryClient.invalidateQueries({
        queryKey: locationQueryKeys.zoneDropdown(),
      });
      toast.success("Zone deleted successfully");
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, { fallback: "Failed to delete zone" }),
      );
    },
  });
};
