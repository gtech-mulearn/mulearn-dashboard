"use client";

import { AlertCircle } from "lucide-react";
import { useCallback, useState } from "react";
import Pagination from "@/components/dashboard/table/pagination";
import { SearchBar } from "@/components/dashboard/table/SearchBar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { LEADERBOARD_PER_PAGE, useLeaderboard } from "../hooks/use-leaderboard";
import type { KarmaCategory, TimeFrame } from "../types";
import { LeaderboardCard } from "./leaderboard-card";
import { LeaderboardControls } from "./leaderboard-controls";
import { Podium } from "./podium";

interface LeaderboardViewProps {
  category: KarmaCategory;
  timeframe: TimeFrame;
}

export function LeaderboardView({ category, timeframe }: LeaderboardViewProps) {
  const [search, setSearch] = useState("");
  const [pageIndex, setPageIndex] = useState(1);
  const {
    data: result,
    isLoading,
    isError,
  } = useLeaderboard(category, timeframe, search, pageIndex);
  const data = result?.entries;
  const pagination = result?.pagination;

  const handleSearch = useCallback((value: string) => {
    setSearch(value);
    setPageIndex(1);
  }, []);

  // Podium only on the unfiltered first page; elsewhere every row is a list row.
  const showPodium = !search && pageIndex === 1 && (data?.length ?? 0) >= 3;

  return (
    <div className="space-y-6">
      {/* Controls */}
      <LeaderboardControls category={category} timeframe={timeframe} />

      <SearchBar
        onSearch={handleSearch}
        placeholder={
          category === "campus"
            ? "Search by college name or code"
            : "Search by name or MUID"
        }
        size="md"
        showButton={false}
        className="max-w-md"
      />

      {isLoading ? (
        <div className="space-y-8">
          {/* Podium skeleton */}
          <div className="flex items-end justify-center gap-3 md:gap-6 px-4 pt-8">
            <Skeleton className="h-52 flex-1 rounded-2xl" />
            <Skeleton className="h-64 flex-1 rounded-2xl -translate-y-6" />
            <Skeleton className="h-48 flex-1 rounded-2xl" />
          </div>
          {/* List skeleton */}
          <div className="rounded-2xl border border-border overflow-hidden">
            <Skeleton className="h-14 w-full rounded-none" />
            <Skeleton className="h-10 w-full rounded-none border-b border-border" />
            {[1, 2, 3, 4, 5].map((key) => (
              <Skeleton
                key={key}
                className="h-[68px] w-full rounded-none border-b border-border last:border-0"
              />
            ))}
          </div>
        </div>
      ) : isError ? (
        <div className="min-h-[50vh] flex flex-col items-center justify-center px-4">
          <Alert variant="destructive" className="max-w-sm">
            <AlertCircle />
            <AlertDescription>
              Failed to load leaderboard data.
            </AlertDescription>
          </Alert>
        </div>
      ) : data && data.length > 0 ? (
        <div className="space-y-8">
          {/* Podium (top 3 cards) */}
          {showPodium && (
            <div data-tour-id="page:leaderboard:podium">
              <Podium entries={data} />
            </div>
          )}

          {/* All contributors section */}
          <div
            data-tour-id="page:leaderboard:list"
            className="rounded-2xl border border-border overflow-hidden shadow-sm"
          >
            {/* Table column headers */}
            <div className="flex items-center py-2.5 px-4 md:px-8 bg-muted/50 border-b border-border">
              <div className="w-10 md:w-14 flex-shrink-0">
                <span className="text-[10px] uppercase tracking-widest font-semibold text-muted-foreground">
                  Rank
                </span>
              </div>
              <div className="flex-1 pl-12">
                <span className="text-[10px] uppercase tracking-widest font-semibold text-muted-foreground">
                  Learner
                </span>
              </div>
              <div className="w-28 md:w-40 text-right flex-shrink-0">
                <span className="text-[10px] uppercase tracking-widest font-semibold text-muted-foreground">
                  Karma
                </span>
              </div>
            </div>

            {/* Rows (rank 4 and below when podium shown) */}
            <div className="bg-card">
              {(showPodium ? data.slice(3) : data).map((entry) => (
                <LeaderboardCard key={entry.id} entry={entry} />
              ))}
            </div>
          </div>

          {pagination && (
            <Pagination
              currentPage={pageIndex}
              totalPages={pagination.totalPages}
              perPage={LEADERBOARD_PER_PAGE}
              totalCount={pagination.count}
              handlePreviousClick={() =>
                setPageIndex((p) => Math.max(1, p - 1))
              }
              handleNextClick={() => setPageIndex((p) => p + 1)}
            />
          )}
        </div>
      ) : (
        <div className="min-h-[50vh] flex items-center justify-center">
          <p className="text-muted-foreground">
            {!search
              ? "No leaderboard data available."
              : category === "students" && timeframe === "monthly"
                ? "No karma yet this month."
                : "No results found."}
          </p>
        </div>
      )}
    </div>
  );
}
