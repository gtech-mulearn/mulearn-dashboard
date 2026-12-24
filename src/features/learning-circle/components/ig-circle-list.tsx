/**
 * Interest Group Circle List
 *
 * 📍 src/features/learning-circle/components/ig-circle-list.tsx
 *
 * All learning circles of one interest group. Search, status and group are
 * applied and paginated by the backend, with the same filters as the app.
 */

"use client";

import { ArrowLeft, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { StateDisplay } from "@/components/ui/state-display";
import { useInterestGroupsList } from "@/features/profile";
import { useDebounce } from "@/hooks/use-debounce";
import { useCircles } from "../hooks";
import { CircleCard } from "./circle-card";

/** Page size `useCircles` requests. */
const CIRCLES_PER_PAGE = 12;

const STATUSES = [
  { value: undefined, label: "All" },
  { value: "not_joined", label: "Not joined" },
  { value: "joined", label: "Joined" },
  { value: "pending", label: "Pending" },
] as const;

type CircleStatus = (typeof STATUSES)[number]["value"];

export function IgCircleList({ igId }: { igId: string }) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [status, setStatus] = useState<CircleStatus>();
  const search = useDebounce(searchQuery, 300).trim();

  // The page belongs to one set of filters: any change starts again at page 1.
  const filterKey = JSON.stringify([igId, search, status]);
  const [paging, setPaging] = useState({ filterKey, page: 1 });
  const page = paging.filterKey === filterKey ? paging.page : 1;
  // Forget the old page, so returning to the earlier filters doesn't restore it.
  if (paging.filterKey !== filterKey) setPaging({ filterKey, page: 1 });

  const { data: igData } = useInterestGroupsList();
  const { data, isLoading, isError, isPlaceholderData, refetch } = useCircles(
    search,
    page,
    { status, ig: igId },
  );

  const interestGroups = igData?.interestGroup ?? [];
  const igName = interestGroups.find((group) => group.id === igId)?.name;
  const circles = data?.circles ?? [];
  const pagination = data?.pagination;
  // Joining can empty the last page; the backend then answers with the new last.
  const currentPage = Math.min(page, pagination?.totalPages ?? page);
  const isFiltered = Boolean(search || status);

  return (
    <div className="w-full space-y-6 py-6 sm:py-8">
      <Button
        variant="ghost"
        className="group gap-2 text-muted-foreground hover:text-foreground"
        asChild
      >
        <Link href={`/dashboard/interest-groups/${igId}`}>
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
          Back to {igName ?? "Interest Group"}
        </Link>
      </Button>

      <PageHeader
        title="Learning Circles"
        description={
          igName ? `Circles in ${igName}` : "Circles in this interest group"
        }
      />

      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              aria-label="Search circles"
              placeholder="Search circles by name…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-12 rounded-xl bg-card pl-11"
            />
          </div>
          <Select
            value={igId}
            onValueChange={(id) =>
              router.replace(
                `/dashboard/interest-groups/${id}/learning-circles`,
              )
            }
          >
            <SelectTrigger
              aria-label="Interest group"
              className="h-12 w-full rounded-xl bg-card sm:w-60"
            >
              <SelectValue>{igName ?? "Interest group"}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {interestGroups.map((group) => (
                <SelectItem key={group.id} value={group.id}>
                  {group.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-wrap gap-2">
          {STATUSES.map((option) => (
            <Button
              key={option.label}
              size="sm"
              variant={status === option.value ? "default" : "outline"}
              aria-pressed={status === option.value}
              onClick={() => setStatus(option.value)}
            >
              {option.label}
            </Button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {["a", "b", "c", "d", "e", "f"].map((key) => (
            <Skeleton key={key} className="h-44 rounded-[22px]" />
          ))}
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-card p-10 text-center">
          <p className="text-sm text-muted-foreground">
            Couldn't load learning circles.
          </p>
          <Button variant="outline" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : circles.length === 0 ? (
        <StateDisplay
          variant="no-results"
          size="sm"
          className="rounded-2xl border border-border bg-card"
          title={isFiltered ? undefined : "No Learning Circles Yet"}
          description={
            isFiltered
              ? undefined
              : "This interest group doesn't have any learning circles yet."
          }
          action={
            isFiltered ? (
              <Button
                variant="outline"
                onClick={() => {
                  setSearchQuery("");
                  setStatus(undefined);
                }}
              >
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div
          className={`grid gap-4 transition-opacity sm:grid-cols-2 lg:grid-cols-3 ${isPlaceholderData ? "opacity-60" : ""}`}
        >
          {circles.map((circle) => (
            <div key={circle.id} className="min-w-0">
              <CircleCard circle={circle} hideJoin={status === "joined"} />
            </div>
          ))}
        </div>
      )}

      {!isError && pagination && pagination.totalPages > 1 && (
        <Pagination
          currentPage={currentPage}
          totalPages={pagination.totalPages}
          perPage={CIRCLES_PER_PAGE}
          totalCount={pagination.count}
          currentPageCount={circles.length}
          // Until the new results load, the totals belong to the previous query.
          disabled={isPlaceholderData}
          handlePreviousClick={() =>
            setPaging({ filterKey, page: Math.max(1, currentPage - 1) })
          }
          handleNextClick={() =>
            setPaging({
              filterKey,
              page: Math.min(pagination.totalPages, currentPage + 1),
            })
          }
        />
      )}
    </div>
  );
}
