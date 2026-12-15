import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiResponseError } from "@/hooks/use-get-error";
import {
  addState,
  deleteState,
  fetchStateList,
  fetchStates,
  updateState,
} from "../api/locations.api";
import type { UpdateStateInput } from "../schema";
import type { LocationParams } from "../types";
import { locationQueryKeys } from "./query-keys";

export const useStates = (params: LocationParams) => {
  return useQuery({
    queryKey: locationQueryKeys.stateList(params),
    queryFn: () => fetchStates(params),
    placeholderData: (previousData) => previousData,
    enabled: params.enabled ?? true,
  });
};

export const useStateDropdown = (enabled = false) => {
  return useQuery({
    queryKey: locationQueryKeys.stateDropdown(),
    queryFn: fetchStateList,
    enabled,
    refetchOnWindowFocus: false,
  });
};

export const useAddState = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: addState,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: locationQueryKeys.states() });
      queryClient.invalidateQueries({
        queryKey: locationQueryKeys.stateDropdown(),
      });
      toast.success("State added successfully");
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, { fallback: "Failed to add state" }),
      );
    },
  });
};

export const useUpdateState = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateStateInput) => updateState(data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: locationQueryKeys.states(),
        exact: false,
      });
      queryClient.invalidateQueries({
        queryKey: locationQueryKeys.stateDropdown(),
        exact: false,
      });
      toast.success("State updated successfully");
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, { fallback: "Failed to update state" }),
      );
    },
  });
};

export const useDeleteState = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteState,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: locationQueryKeys.states() });
      queryClient.invalidateQueries({
        queryKey: locationQueryKeys.stateDropdown(),
      });
      toast.success("State deleted successfully");
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, { fallback: "Failed to delete state" }),
      );
    },
  });
};
