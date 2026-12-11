"use client";

import { LineChart, Trophy } from "lucide-react";
import {
  formatDateOnly,
  formatReviewMonth,
  InternPageHeader,
  MonthlyReviewForm,
  useMonthlyReviewPrefill,
} from "@/features/intern";

const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  NONE: { label: "Not submitted", className: "text-warning" },
  PENDING: { label: "Pending", className: "text-warning" },
  APPROVED: { label: "Approved", className: "text-success" },
  REJECTED: { label: "Rejected", className: "text-destructive" },
};

export function MonthlyReviewPageClient() {
  const { data: prefill } = useMonthlyReviewPrefill();

  const status = STATUS_LABEL[prefill?.existing_review?.status ?? "NONE"];

  return (
    <div className="w-full space-y-6">
      <InternPageHeader
        data-tour-id="page:intern-monthly-review:header"
        icon={LineChart}
        iconTone="bg-brand-purple/10 text-brand-purple"
        title="Monthly Review"
        description={
          prefill ? (
            <>
              {formatReviewMonth(prefill)} · window{" "}
              <strong className="text-foreground">
                {formatDateOnly(prefill.opens_on)} –{" "}
                {formatDateOnly(prefill.closes_on)}
              </strong>{" "}
              (IST)
            </>
          ) : (
            "Reflect on your month during the last 2 and first 2 days of each month."
          )
        }
      >
        {prefill && (
          <div
            className="flex items-center gap-3 rounded-xl border border-border/60 bg-card p-3"
            data-tour-id="page:intern-monthly-review:status"
          >
            <div className="p-2 bg-brand-blue/10 rounded-xl">
              <Trophy className="w-6 h-6 text-brand-blue" />
            </div>
            <div className="flex flex-col justify-center gap-1">
              <span className="text-sm font-semibold text-brand-blue leading-none">
                {formatReviewMonth(prefill)}
              </span>
              <span className="text-xs font-medium text-muted-foreground leading-none">
                Status:{" "}
                <span className={`font-semibold ${status.className}`}>
                  {status.label}
                </span>
                {" · "}
                {prefill.window_open ? (
                  <span className="text-success font-semibold">
                    Window open
                  </span>
                ) : (
                  <span className="font-semibold">
                    Opens {formatDateOnly(prefill.opens_on)}
                  </span>
                )}
              </span>
            </div>
          </div>
        )}
      </InternPageHeader>

      <div
        className="max-w-4xl mx-auto"
        data-tour-id="page:intern-monthly-review:form"
      >
        <MonthlyReviewForm />
      </div>
    </div>
  );
}
