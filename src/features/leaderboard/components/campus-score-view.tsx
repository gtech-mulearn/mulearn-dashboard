"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import Pagination from "@/components/dashboard/table/pagination";
import { SearchBar } from "@/components/dashboard/table/SearchBar";
import { Card } from "@/components/ui/card";
import { QueryErrorState } from "@/components/ui/query-error-state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StateDisplay } from "@/components/ui/state-display";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useCampusScoreBoard } from "../hooks/use-campus-score";
import { LEADERBOARD_PER_PAGE } from "../hooks/use-leaderboard";
import { isNoDataForPeriod } from "../lib/campus-score-period";
import { LeaderboardControls } from "./leaderboard-controls";

const ALL = "ALL";
// shortcut: the API doesn't say when its records start, so offer three years;
// a year with no data shows an empty board. Extend when older data matters.
const YEARS_SHOWN = 3;
const MONTHS = Array.from({ length: 12 }, (_, i) =>
  new Date(2000, i, 1).toLocaleString("en", { month: "long" }),
);

const COLUMNS = [
  { key: "lc_count", label: "Learning circles" },
  { key: "mument_count", label: "Muments" },
  { key: "ip_count", label: "Impact projects" },
  { key: "cvp_count", label: "Volunteer tasks" },
  { key: "karma_score", label: "From karma" },
  { key: "campus_points", label: "Campus points" },
] as const;

export function CampusScoreView() {
  const [year, setYear] = useState(ALL);
  const [month, setMonth] = useState(ALL);
  const [search, setSearch] = useState("");
  const [pageIndex, setPageIndex] = useState(1);
  const thisYear = new Date().getFullYear();

  const query = useCampusScoreBoard({
    search,
    pageIndex,
    perPage: LEADERBOARD_PER_PAGE,
    year: year === ALL ? undefined : Number(year),
    month: year === ALL || month === ALL ? undefined : Number(month),
  });
  const noData = isNoDataForPeriod(query.error);
  const rows = noData ? [] : (query.data?.data ?? []);
  const pagination = query.data?.pagination;

  const handleSearch = useCallback((value: string) => {
    setSearch(value);
    setPageIndex(1);
  }, []);

  return (
    <div className="space-y-6">
      <LeaderboardControls category="campus-score" />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchBar
          onSearch={handleSearch}
          placeholder="Search by college name or code"
          size="md"
          showButton={false}
          className="max-w-md"
        />
        <Select
          value={year}
          onValueChange={(value) => {
            setYear(value);
            setMonth(ALL);
            setPageIndex(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-36" aria-label="Year">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All time</SelectItem>
            {Array.from({ length: YEARS_SHOWN }, (_, i) => thisYear - i).map(
              (y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ),
            )}
          </SelectContent>
        </Select>
        {year !== ALL && (
          <Select
            value={month}
            onValueChange={(value) => {
              setMonth(value);
              setPageIndex(1);
            }}
          >
            <SelectTrigger className="w-full sm:w-40" aria-label="Month">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Whole year</SelectItem>
              {MONTHS.map((name, i) => (
                <SelectItem key={name} value={String(i + 1)}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      <p className="text-sm text-muted-foreground">
        Score = student karma ÷ 1000 × 0.60 + points for approved campus work.
      </p>

      {query.isLoading ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : query.isError && !noData ? (
        <QueryErrorState
          title="Couldn't load the leaderboard"
          error={query.error}
          onRetry={() => query.refetch()}
        />
      ) : rows.length === 0 ? (
        <StateDisplay
          variant="no-results"
          title={
            search && !noData ? "No college found" : "No scores for this period"
          }
        />
      ) : (
        <>
          <Card className="overflow-x-auto py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Rank</TableHead>
                  <TableHead>College</TableHead>
                  {COLUMNS.map((c) => (
                    <TableHead key={c.key} className="text-right">
                      {c.label}
                    </TableHead>
                  ))}
                  <TableHead className="text-right">Score</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-semibold">{row.rank}</TableCell>
                    <TableCell className="min-w-48 whitespace-normal">
                      <Link
                        href={`/dashboard/campus/${row.id}`}
                        prefetch={false}
                        className="font-medium hover:underline"
                      >
                        {row.title}
                      </Link>
                    </TableCell>
                    {COLUMNS.map((c) => (
                      <TableCell key={c.key} className="text-right">
                        {row[c.key].toLocaleString()}
                      </TableCell>
                    ))}
                    <TableCell className="text-right font-bold">
                      {row.total_score.toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
          {pagination && (
            <Pagination
              currentPage={pageIndex}
              totalPages={pagination.totalPages}
              perPage={LEADERBOARD_PER_PAGE}
              totalCount={pagination.count}
              disabled={query.isPlaceholderData}
              handlePreviousClick={() => setPageIndex((p) => p - 1)}
              handleNextClick={() => setPageIndex((p) => p + 1)}
            />
          )}
        </>
      )}
    </div>
  );
}
