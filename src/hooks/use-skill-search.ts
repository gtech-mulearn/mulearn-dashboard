import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { toast } from "sonner";
import { z } from "zod";
import { apiClient } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import { getApiResponseError } from "@/hooks/use-get-error";
import { ApiResponseSchema } from "@/lib/schemas/api-response";
import { useDebounce } from "./use-debounce";

export const SkillResultSchema = z.object({
  id: z.string(),
  name: z.string(),
  code: z.string(),
  description: z.string().nullable().optional(),
  icon: z.string().nullable().optional(),
  is_active: z.boolean().optional(),
});

export type SkillResult = z.infer<typeof SkillResultSchema>;

const SkillListResponseSchema = ApiResponseSchema(
  z.object({
    skills: z.array(SkillResultSchema),
  }),
);

const SkillCreateResponseSchema = ApiResponseSchema(SkillResultSchema);

/** Backend `code` is unique, max 20 chars, stored uppercase. */
export function deriveSkillCode(name: string): string {
  return name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 20)
    .replace(/_+$/g, "");
}

const EMPTY_EXCLUDED: string[] = [];
const EMPTY_SKILLS: SkillResult[] = [];

export const skillKeys = {
  all: ["skills"] as const,
  search: (term: string, activeOnly: boolean, perPage: number) =>
    [...skillKeys.all, "search", { term, activeOnly, perPage }] as const,
};

export interface SkillSearchOptions {
  /** Skill ids to hide from results (e.g. already selected) */
  excludedIds?: string[];
  /** Skill names to hide from results, case-insensitive (for name-based values) */
  excludedNames?: string[];
  /** Only return active skills (default true) */
  activeOnly?: boolean;
  /** Max results per query (default 15) */
  perPage?: number;
}

export function useSkillSearch({
  excludedIds = EMPTY_EXCLUDED,
  excludedNames = EMPTY_EXCLUDED,
  activeOnly = true,
  perPage = 15,
}: SkillSearchOptions = {}) {
  const queryClient = useQueryClient();
  const [query, setQuery] = React.useState("");
  const debouncedQuery = useDebounce(query, 300);
  const term = debouncedQuery.trim();

  const serializedExcluded = `${excludedIds.join(",")}|${excludedNames.join(",")}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: serializedExcluded is the actual value dependency for stable recreation
  const isExcluded = React.useMemo(() => {
    const ids = new Set(excludedIds);
    const names = new Set(excludedNames.map((n) => n.trim().toLowerCase()));
    return (s: SkillResult) =>
      ids.has(s.id) || names.has(s.name.trim().toLowerCase());
  }, [serializedExcluded]);

  const search = useQuery({
    queryKey: skillKeys.search(term, activeOnly, perPage),
    queryFn: async () => {
      const params = new URLSearchParams({
        search: term,
        perPage: String(perPage),
        pageIndex: "1",
        sortBy: "name",
        isAsc: "true",
        activeOnly: String(activeOnly),
      });
      const res = await apiClient.get(
        `${endpoints.skills.list}?${params}`,
        SkillListResponseSchema,
      );
      return res.response.skills ?? [];
    },
    enabled: !!term,
    retry: false,
  });

  React.useEffect(() => {
    if (search.error) {
      toast.error(
        getApiResponseError(search.error, { fallback: "Skill search failed" }),
      );
    }
  }, [search.error]);

  // Empty input clears instantly instead of waiting for the debounce.
  const skills =
    query.trim() && term ? (search.data ?? EMPTY_SKILLS) : EMPTY_SKILLS;
  const results = React.useMemo(
    () => skills.filter((s) => !isExcluded(s)),
    [skills, isExcluded],
  );
  // Exact (case-insensitive) name match, including excluded ones — hides "Create".
  const hasExactMatch = skills.some(
    (s) => s.name.toLowerCase() === term.toLowerCase(),
  );
  const isLoading = !!term && search.isFetching;

  const handleSearch = React.useCallback((val: string) => setQuery(val), []);
  const clearResults = React.useCallback(() => setQuery(""), []);

  const create = useMutation({
    mutationFn: async (body: { name: string; code: string }) => {
      const res = await apiClient.post(
        endpoints.skills.create,
        { ...body, is_active: true },
        SkillCreateResponseSchema,
      );
      return res.response;
    },
    onSuccess: (skill) => {
      toast.success(`Skill "${skill.name}" created`);
      // Every mounted picker shares these keys, so all of them see the new skill.
      void queryClient.invalidateQueries({ queryKey: skillKeys.all });
    },
    onError: (error) => {
      toast.error(
        getApiResponseError(error, { fallback: "Failed to create skill" }),
      );
    },
  });
  const { mutateAsync } = create;

  /** Create a skill via POST /skill/create/ (admin only). Returns null on failure. */
  const createSkill = React.useCallback(
    async (name: string, code?: string): Promise<SkillResult | null> => {
      const trimmed = name.trim();
      const finalCode = (code ?? deriveSkillCode(trimmed)).trim();
      if (!trimmed || !finalCode) {
        toast.error("Skill name must contain letters or numbers");
        return null;
      }
      try {
        return await mutateAsync({
          name: trimmed.slice(0, 75),
          code: finalCode,
        });
      } catch {
        return null; // already toasted in onError
      }
    },
    [mutateAsync],
  );
  const isCreating = create.isPending;

  // Results correspond to the current input (debounce caught up, fetch done).
  const isSettled = query === debouncedQuery && !isLoading;

  return {
    query,
    results,
    isLoading,
    isSettled,
    isCreating,
    hasExactMatch,
    handleSearch,
    clearResults,
    createSkill,
  };
}
