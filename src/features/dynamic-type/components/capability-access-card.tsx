"use client";

import { Loader2, Search, Trash2, UserPlus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { QueryErrorState } from "@/components/ui/query-error-state";
import type { CapabilityUserMatch } from "../api/dynamic-type.api";
import {
  useCapabilityUserSearch,
  useCreateDynamicUser,
  useDeleteDynamicUser,
  useDynamicUsers,
} from "../hooks";
import { MIN_CAPABILITY_SEARCH_LENGTH } from "../hooks/use-capability-user-search";

const SEARCH_DEBOUNCE_MS = 250;

/**
 * Reusable admin panel for granting / revoking a dynamic capability (`type`)
 * per user via a live user search box (`GET /api/v1/dashboard/user/search/`).
 */
export function CapabilityAccessCard({
  type,
  title = "Access control",
  description = "Search and select users to grant access. Admins always have access.",
}: {
  type: string;
  title?: string;
  description?: string;
}) {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  useEffect(() => {
    const timer = setTimeout(
      () => setDebouncedQuery(query),
      SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [query]);

  const access = useDynamicUsers(type);
  const search = useCapabilityUserSearch(debouncedQuery);
  const grant = useCreateDynamicUser();
  const revoke = useDeleteDynamicUser();

  const grantedUsers = access.data ?? [];
  // Without the current list we can't tell who already has access.
  const accessUnknown = !access.data;
  const grantedMuids = useMemo(
    () => new Set((access.data ?? []).map((u) => u.muid)),
    [access.data],
  );

  const searchActive =
    query.trim().length >= MIN_CAPABILITY_SEARCH_LENGTH &&
    debouncedQuery.trim().length >= MIN_CAPABILITY_SEARCH_LENGTH;
  const searching =
    query.trim().length >= MIN_CAPABILITY_SEARCH_LENGTH &&
    (query !== debouncedQuery || search.isFetching);
  const results = search.data ?? [];

  function handleGrant(user: CapabilityUserMatch) {
    grant.mutate(
      { type, user: user.muid },
      {
        onSuccess: () => {
          setQuery("");
          setDebouncedQuery("");
        },
      },
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>

      <div className="space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search users by name or muid (min 2 chars)…"
            className="pl-9"
          />
        </div>

        {searching && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Searching…
          </p>
        )}

        {searchActive && !searching && search.isError && (
          <QueryErrorState
            title="Couldn't search users."
            error={search.error}
            onRetry={() => search.refetch()}
          />
        )}

        {searchActive && !searching && search.isSuccess && (
          <ul className="max-h-56 divide-y overflow-y-auto rounded-md border">
            {results.length === 0 ? (
              <li className="p-3 text-xs text-muted-foreground">
                No matching users found.
              </li>
            ) : (
              results.map((u) => {
                const alreadyGranted = grantedMuids.has(u.muid);
                return (
                  <li
                    key={u.muid}
                    className="flex items-center justify-between gap-3 p-2.5 hover:bg-muted/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {u.full_name}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {u.muid}
                      </p>
                    </div>
                    {alreadyGranted ? (
                      <Badge variant="secondary">Has access</Badge>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={grant.isPending || accessUnknown}
                        onClick={() => handleGrant(u)}
                      >
                        <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                        Grant
                      </Button>
                    )}
                  </li>
                );
              })
            )}
          </ul>
        )}
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground">
          Users with access
          {access.data ? ` (${grantedUsers.length})` : ""}
        </p>
        {access.isError && !access.data ? (
          <QueryErrorState
            title="Couldn't load who has access."
            error={access.error}
            onRetry={() => access.refetch()}
          />
        ) : access.isLoading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : grantedUsers.length === 0 ? (
          <p className="rounded-md border border-dashed p-4 text-center text-xs text-muted-foreground">
            No delegated users yet. Only Admins currently have access.
          </p>
        ) : (
          <ul className="divide-y rounded-md border">
            {grantedUsers.map((u) => (
              <li
                key={u.id}
                className="flex items-center justify-between gap-3 p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{u.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {u.muid}
                    {u.email ? ` · ${u.email}` : ""}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  disabled={revoke.isPending}
                  onClick={() => revoke.mutate(u.id)}
                >
                  <Trash2 className="mr-1 h-3.5 w-3.5" />
                  Revoke
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
