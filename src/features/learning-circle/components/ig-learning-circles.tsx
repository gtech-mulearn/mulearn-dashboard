/**
 * Interest Group Learning Circles
 *
 * 📍 src/features/learning-circle/components/ig-learning-circles.tsx
 *
 * Preview of one interest group's circles for its detail page. The IG detail
 * response carries no circles, so they come from the circle list filtered by
 * the group (`?ig=<id>`); "See all" opens the group's full list. Signed-in
 * users only: the circle list answers visitors with a redirect to /login.
 */

"use client";

import { ArrowRight, Users } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCircles } from "../hooks";
import { CircleCard } from "./circle-card";

const PREVIEW_COUNT = 6;

export function IgLearningCircles({ igId }: { igId: string }) {
  const { data, isLoading, isError, refetch } = useCircles("", 1, {
    ig: igId,
  });

  const circles = data?.circles.slice(0, PREVIEW_COUNT) ?? [];
  const total = data?.pagination.count ?? 0;

  return (
    <section className="rounded-3xl border border-border/50 bg-card p-5 sm:p-8 shadow-sm transition-all hover:shadow-md hover:border-primary/20">
      <div className="mb-4 sm:mb-6 flex items-center gap-3">
        <div className="p-2 sm:p-2.5 rounded-xl bg-primary/10 text-primary">
          <Users className="h-5 w-5 sm:h-6 sm:w-6" />
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-foreground">
          Learning Circles
        </h2>
        {total > circles.length && (
          <Button variant="outline" size="sm" className="ml-auto" asChild>
            <Link href={`/dashboard/interest-groups/${igId}/learning-circles`}>
              See all {total.toLocaleString()}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-44 rounded-[22px]" />
          <Skeleton className="h-44 rounded-[22px]" />
        </div>
      ) : isError ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Couldn't load this group's learning circles.
          </p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : circles.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No learning circles in this interest group yet.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {circles.map((circle) => (
            <div key={circle.id} className="min-w-0">
              <CircleCard circle={circle} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
