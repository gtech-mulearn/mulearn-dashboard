"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { igKeys } from "@/features/interest-groups";
import { getApiResponseError } from "@/hooks/use-get-error";
import {
  activateInterestGroup as apiActivateIG,
  createInterestGroup as apiCreateIG,
  deactivateInterestGroup as apiDeactivateIG,
  deleteInterestGroup as apiDeleteIG,
  exportIgCSV as apiExportCSV,
  partialUpdateInterestGroup as apiPartialUpdateIG,
  removeIgCoverImage as apiRemoveIgCoverImage,
  removeIgIconImage as apiRemoveIgIconImage,
  updateInterestGroup as apiUpdateIG,
  uploadIgCoverImage as apiUploadIgCoverImage,
  uploadIgIconImage as apiUploadIgIconImage,
  getAdminInterestGroups,
} from "../api/manage-ig.api";
import type { InterestGroupUpdate } from "../schemas";
import { manageIgKeys } from "./query-keys";

type IgImagesInput = { coverImage?: File | null; iconImage?: File | null };

export function useInterestGroupsAdmin() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("");

  const { data, isLoading, refetch } = useQuery({
    queryKey: manageIgKeys.adminGroupList({ page, perPage, search, sortBy }),
    queryFn: () =>
      getAdminInterestGroups({
        pageIndex: page,
        perPage,
        search,
        sortBy,
      }),
  });

  const createMutation = useMutation({
    mutationFn: ({
      data,
      images,
    }: {
      data: Parameters<typeof apiCreateIG>[0];
      images?: IgImagesInput;
    }) => apiCreateIG(data, images),
    onSuccess: () => {
      toast.success("Interest Group created successfully");
      queryClient.invalidateQueries({ queryKey: manageIgKeys.adminGroups() });
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, {
          fallback: "Failed to create interest group",
        }),
      );
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: InterestGroupUpdate }) =>
      apiUpdateIG(id, data),
    onSuccess: (_, variables) => {
      toast.success("Interest Group updated successfully");
      queryClient.invalidateQueries({ queryKey: manageIgKeys.adminGroups() });
      queryClient.invalidateQueries({ queryKey: igKeys.detail(variables.id) });
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, {
          fallback: "Failed to update interest group",
        }),
      );
    },
  });

  const partialUpdateMutation = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Partial<InterestGroupUpdate>;
    }) => apiPartialUpdateIG(id, data),
    onSuccess: (_, variables) => {
      toast.success("Interest Group partially updated");
      queryClient.invalidateQueries({ queryKey: manageIgKeys.adminGroups() });
      queryClient.invalidateQueries({ queryKey: igKeys.detail(variables.id) });
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, {
          fallback: "Failed to update interest group",
        }),
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiDeleteIG(id),
    onSuccess: () => {
      toast.success("Interest Group deleted successfully");
      queryClient.invalidateQueries({ queryKey: manageIgKeys.adminGroups() });
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, {
          fallback: "Failed to delete interest group",
        }),
      );
    },
  });

  const uploadCoverImageMutation = useMutation({
    mutationFn: ({ id, file }: { id: string; file: File; silent?: boolean }) =>
      apiUploadIgCoverImage(id, file),
    onSuccess: (_, variables) => {
      if (!variables.silent) toast.success("Cover image updated");
      queryClient.invalidateQueries({ queryKey: manageIgKeys.adminGroups() });
      queryClient.invalidateQueries({ queryKey: igKeys.detail(variables.id) });
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, {
          fallback: "Failed to upload cover image",
        }),
      );
    },
  });

  const removeCoverImageMutation = useMutation({
    mutationFn: ({ id }: { id: string; silent?: boolean }) =>
      apiRemoveIgCoverImage(id),
    onSuccess: (_, variables) => {
      if (!variables.silent) toast.success("Cover image removed");
      queryClient.invalidateQueries({ queryKey: manageIgKeys.adminGroups() });
      queryClient.invalidateQueries({ queryKey: igKeys.detail(variables.id) });
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, {
          fallback: "Failed to remove cover image",
        }),
      );
    },
  });

  const uploadIconImageMutation = useMutation({
    mutationFn: ({ id, file }: { id: string; file: File; silent?: boolean }) =>
      apiUploadIgIconImage(id, file),
    onSuccess: (_, variables) => {
      if (!variables.silent) toast.success("Icon image updated");
      queryClient.invalidateQueries({ queryKey: manageIgKeys.adminGroups() });
      queryClient.invalidateQueries({ queryKey: igKeys.detail(variables.id) });
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, { fallback: "Failed to upload icon image" }),
      );
    },
  });

  const removeIconImageMutation = useMutation({
    mutationFn: ({ id }: { id: string; silent?: boolean }) =>
      apiRemoveIgIconImage(id),
    onSuccess: (_, variables) => {
      if (!variables.silent) toast.success("Icon image removed");
      queryClient.invalidateQueries({ queryKey: manageIgKeys.adminGroups() });
      queryClient.invalidateQueries({ queryKey: igKeys.detail(variables.id) });
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, { fallback: "Failed to remove icon image" }),
      );
    },
  });

  const activateMutation = useMutation({
    mutationFn: (id: string) => apiActivateIG(id),
    onSuccess: (_, id) => {
      toast.success("Interest Group activated");
      queryClient.invalidateQueries({ queryKey: manageIgKeys.adminGroups() });
      queryClient.invalidateQueries({ queryKey: igKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: igKeys.all });
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, {
          fallback: "Failed to activate interest group",
        }),
      );
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => apiDeactivateIG(id),
    onSuccess: (_, id) => {
      toast.success("Interest Group deactivated");
      queryClient.invalidateQueries({ queryKey: manageIgKeys.adminGroups() });
      queryClient.invalidateQueries({ queryKey: igKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: igKeys.all });
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, {
          fallback: "Failed to deactivate interest group",
        }),
      );
    },
  });

  const exportCSV = async () => {
    try {
      const blob = await apiExportCSV();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `interest_groups_${new Date().toISOString()}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast.success("CSV exported successfully");
    } catch (error) {
      toast.error(
        getApiResponseError(error, { fallback: "Failed to export CSV" }),
      );
    }
  };

  return {
    interestGroups: data?.data || [],
    isLoading,
    page,
    perPage,
    search,
    sortBy,
    totalCount: data?.pagination.count || 0,
    totalPages: data?.pagination.totalPages || 0,
    setPage,
    setPerPage,
    setSearch,
    setSortBy,
    createInterestGroup: (
      data: Parameters<typeof apiCreateIG>[0],
      images?: IgImagesInput,
    ) => createMutation.mutateAsync({ data, images }),
    updateInterestGroup: (id: string, data: InterestGroupUpdate) =>
      updateMutation.mutateAsync({ id, data }),
    partialUpdateInterestGroup: (
      id: string,
      data: Partial<InterestGroupUpdate>,
    ) => partialUpdateMutation.mutateAsync({ id, data }),
    deleteInterestGroup: deleteMutation.mutateAsync,
    activateInterestGroup: activateMutation.mutateAsync,
    deactivateInterestGroup: deactivateMutation.mutateAsync,
    isActivating: activateMutation.isPending,
    isDeactivating: deactivateMutation.isPending,
    uploadCoverImage: (id: string, file: File, opts?: { silent?: boolean }) =>
      uploadCoverImageMutation.mutateAsync({ id, file, silent: opts?.silent }),
    removeCoverImage: (id: string, opts?: { silent?: boolean }) =>
      removeCoverImageMutation.mutateAsync({ id, silent: opts?.silent }),
    uploadIconImage: (id: string, file: File, opts?: { silent?: boolean }) =>
      uploadIconImageMutation.mutateAsync({ id, file, silent: opts?.silent }),
    removeIconImage: (id: string, opts?: { silent?: boolean }) =>
      removeIconImageMutation.mutateAsync({ id, silent: opts?.silent }),
    isUploadingCoverImage: uploadCoverImageMutation.isPending,
    isRemovingCoverImage: removeCoverImageMutation.isPending,
    isUploadingIconImage: uploadIconImageMutation.isPending,
    isRemovingIconImage: removeIconImageMutation.isPending,
    exportCSV,
    refresh: refetch,
  };
}
