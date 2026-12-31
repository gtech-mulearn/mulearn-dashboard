"use client";

import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCampusOverview } from "@/features/campus-manage";
import { useCampusScoreRow } from "@/features/leaderboard";

export function RankCard() {
  const overview = useCampusOverview();
  const campus = overview.data;
  const row = useCampusScoreRow({
    id: campus?.orgId,
    // The overview gives "-" for a campus without a code.
    search:
      (campus?.campusCode !== "-" && campus?.campusCode) || campus?.collegeName,
  });

  if (overview.isLoading || row.isLoading) {
    return <Skeleton className="h-28 w-full rounded-xl" />;
  }
  // Only a summary: if it can't load, the submissions below still work.
  if (!row.isSuccess) return null;

  const score = row.data;
  const stats = score
    ? [
        { label: "Rank", value: `#${score.rank}` },
        { label: "Campus Score", value: score.total_score },
        { label: "From student karma", value: score.karma_score },
        { label: "From campus work", value: score.campus_points },
      ]
    : [];
  const counts = score
    ? [
        `${score.lc_count} learning circles`,
        `${score.mument_count} Muments`,
        `${score.ip_count} impact projects`,
        `${score.cvp_count} volunteer tasks`,
      ].join(" · ")
    : "";

  return (
    <Card className="py-4">
      <CardContent className="space-y-3 px-4 sm:px-6">
        {score ? (
          <>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {stats.map((s) => (
                <div key={s.label}>
                  <dt className="text-xs text-muted-foreground">{s.label}</dt>
                  <dd className="text-xl font-bold text-foreground">
                    {s.value.toLocaleString()}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-xs text-muted-foreground">Approved: {counts}</p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Your campus isn't on the board yet. Approved work earns points.
          </p>
        )}
        <Link
          href="/dashboard/leaderboard?category=campus-score"
          className="inline-block text-sm font-medium text-primary hover:underline"
        >
          See the full leaderboard
        </Link>
      </CardContent>
    </Card>
  );
}
