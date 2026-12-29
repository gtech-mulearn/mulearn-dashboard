"use client";

import { Badge } from "@/components/ui/badge";
import { EVENT_STATUS_MAP } from "../constants/events.constants";
import type { EventStatus } from "../types";

interface EventStatusBadgeProps {
  status: EventStatus;
  className?: string;
}

/** Shown for a status this build does not know, so a new backend status never breaks the page. */
const UNKNOWN_STATUS = { className: "ig-cat-others" };

export function EventStatusBadge({ status, className }: EventStatusBadgeProps) {
  const config = EVENT_STATUS_MAP[status] ?? {
    ...UNKNOWN_STATUS,
    label: String(status),
  };
  return (
    <Badge className={`${config.className} border-0 ${className ?? ""}`}>
      {config.label}
    </Badge>
  );
}
