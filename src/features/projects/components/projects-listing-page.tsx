"use client";

import { Plus } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import Pagination from "@/components/dashboard/table/pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StateDisplay } from "@/components/ui/state-display";
import { useUserProfile } from "@/features/profile";
import { useDebounce } from "@/hooks/use-debounce";
import { useCreateProject, usePublicProjects } from "../hooks";
import type { ProjectFormValues } from "../schemas";
import { ProjectCard } from "./project-card";
import { ProjectDetailModal } from "./project-detail-modal";
import { ProjectWizard } from "./project-wizard";

const SORT_OPTIONS = [
  { value: "-created_at", label: "Recent" },
  { value: "created_at", label: "Oldest" },
  { value: "-upvotes", label: "Most voted" },
  { value: "upvotes", label: "Least voted" },
];
const DEFAULT_SORT = "-created_at";

export function ProjectsListingPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [search, setSearch] = useState(() => searchParams.get("q") ?? "");
  const [page, setPage] = useState(() => {
    const p = Number(searchParams.get("page"));
    return p > 0 ? p : 1;
  });
  const [sortBy, setSortBy] = useState(() => {
    const s = searchParams.get("sort");
    return SORT_OPTIONS.some((o) => o.value === s)
      ? (s as string)
      : DEFAULT_SORT;
  });
  const [detailId, setDetailId] = useState<string | undefined>();
  const [showWizard, setShowWizard] = useState(false);

  const debouncedSearch = useDebounce(search, 300);

  const { data: profile } = useUserProfile();
  const currentUserId = profile?.id ?? null;
  const currentUserMuid = profile?.muid ?? "";

  const create = useCreateProject(currentUserMuid);

  const handleCreate = async (
    values: ProjectFormValues,
    files: { logo?: File; images?: File[] },
  ) => {
    const result = await create.mutateAsync({
      values,
      logo: files.logo,
      images: files.images,
    });
    toast.success("Project created");
    return result;
  };

  // Sync URL without polluting history
  useEffect(() => {
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("q", debouncedSearch);
    if (sortBy !== DEFAULT_SORT) params.set("sort", sortBy);
    if (page > 1) params.set("page", String(page));
    const qs = params.toString() !== "" ? `?${params}` : "";
    router.replace(`/dashboard/projects${qs}`);
  }, [debouncedSearch, sortBy, page, router]);

  const { data, isLoading, isError, refetch } = usePublicProjects(
    debouncedSearch,
    page,
    sortBy,
  );

  const projects = data?.projects ?? [];
  const pagination = data?.pagination;

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <main className="flex-1 lc-fade-in">
      {/* Sticky header */}
      <div className="sticky top-0 z-30 border-b border-border bg-background/95 px-6 pb-4 pt-6 backdrop-blur-sm md:px-8 md:pt-8">
        <PageHeader
          title={
            <span className="inline-flex items-baseline whitespace-nowrap">
              Projects
              {pagination && (
                <span className="ml-2 text-base font-normal text-muted-foreground">
                  ({pagination.count} total)
                </span>
              )}
            </span>
          }
          action={
            <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
              <div
                className="w-full sm:max-w-xs"
                data-tour-id="page:projects:search"
              >
                <Input
                  aria-label="Search projects"
                  placeholder="Search projects…"
                  value={search}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="h-9"
                />
              </div>
              <Select
                value={sortBy}
                onValueChange={(v) => {
                  setSortBy(v);
                  setPage(1);
                }}
              >
                <SelectTrigger
                  aria-label="Sort projects"
                  className="h-9 w-full sm:w-40"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SORT_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {currentUserId && (
                <Button onClick={() => setShowWizard(true)}>
                  <Plus className="mr-1 h-4 w-4" />
                  Add Project
                </Button>
              )}
            </div>
          }
        />
      </div>

      {/* Scrollable content */}
      <div className="space-y-6 px-6 py-6 md:px-8">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                // biome-ignore lint/suspicious/noArrayIndexKey: stable skeleton list
                key={i}
                className="h-56 animate-pulse rounded-2xl bg-muted"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-2xl bg-destructive/5 p-8 text-center">
            <p className="text-destructive">Failed to load projects.</p>
            <Button onClick={() => refetch()} className="mt-2">
              Try again
            </Button>
          </div>
        ) : projects.length === 0 ? (
          <StateDisplay
            variant="no-results"
            description={
              debouncedSearch
                ? `No projects match "${debouncedSearch}". Try a different path and keep exploring.`
                : "No projects published yet. Be the first!"
            }
          />
        ) : (
          <div
            data-tour-id="page:projects:grid"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
          >
            {projects.map((p) => (
              <ProjectCard
                key={p.id}
                project={p}
                canEdit={false}
                currentUserId={currentUserId}
                onOpen={() => setDetailId(p.id)}
                onEdit={() => {}}
                onDelete={() => {}}
              />
            ))}
          </div>
        )}

        {pagination && pagination.totalPages > 1 && (
          <Pagination
            currentPage={page}
            totalPages={pagination.totalPages}
            perPage={12}
            totalCount={pagination.count}
            handlePreviousClick={() => handlePageChange(page - 1)}
            handleNextClick={() => handlePageChange(page + 1)}
          />
        )}
      </div>

      {detailId && (
        <ProjectDetailModal
          open
          onOpenChange={(o) => {
            if (!o) setDetailId(undefined);
          }}
          projectId={detailId}
          currentUserId={currentUserId}
          canEdit={false}
        />
      )}

      {currentUserMuid && (
        <ProjectWizard
          open={showWizard}
          onOpenChange={setShowWizard}
          ownerMuid={currentUserMuid}
          onSubmit={handleCreate}
        />
      )}
    </main>
  );
}
