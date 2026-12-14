/**
 * Announcement list logic for the Notifications management page.
 *
 * 📍 src/features/notification/lib/announcements.ts
 *
 * The backend returns every announcement, expired ones included, with no
 * filters (`broadcast/list/all/`). Status, source and search are applied
 * here, against one `now`, so counts and rows always agree.
 */

import { format, formatDistance } from "date-fns";
import {
  type AdminBroadcast,
  BROADCAST_SOURCE_LABELS,
  TARGET_TYPE_LABELS,
  type TargetType,
} from "../schemas";

export const ANNOUNCEMENT_STATUSES = ["live", "expired", "all"] as const;
export type AnnouncementStatus = (typeof ANNOUNCEMENT_STATUSES)[number];

export const ANNOUNCEMENT_STATUS_LABELS: Record<AnnouncementStatus, string> = {
  live: "Live",
  expired: "Expired",
  all: "All",
};

export type AnnouncementSource = keyof typeof BROADCAST_SOURCE_LABELS;
export type AnnouncementSourceFilter = AnnouncementSource | "all";

export const ANNOUNCEMENTS_PAGE_SIZE = 20;

export interface AnnouncementFilters {
  status: AnnouncementStatus;
  source: AnnouncementSourceFilter;
  query: string;
}

export const DEFAULT_ANNOUNCEMENT_FILTERS: AnnouncementFilters = {
  status: "live",
  source: "all",
  query: "",
};

/** Live until `expires_at`. An unreadable date never hides a row. */
export function isAnnouncementLive(
  announcement: Pick<AdminBroadcast, "expires_at">,
  now: Date,
): boolean {
  const expires = new Date(announcement.expires_at).getTime();
  return Number.isNaN(expires) || expires > now.getTime();
}

function matchesQuery(announcement: AdminBroadcast, query: string): boolean {
  if (!query) return true;
  return [
    announcement.title,
    announcement.description,
    announcement.target_details?.name,
    announcement.created_by_name,
  ].some((field) => field?.toLowerCase().includes(query));
}

/** Source and search only: the status counts are taken over this set. */
export function scopeAnnouncements(
  announcements: AdminBroadcast[],
  { source, query }: Pick<AnnouncementFilters, "source" | "query">,
): AdminBroadcast[] {
  const q = query.trim().toLowerCase();
  return announcements.filter(
    (a) => (source === "all" || a.source === source) && matchesQuery(a, q),
  );
}

export function countAnnouncementsByStatus(
  announcements: AdminBroadcast[],
  now: Date,
): Record<AnnouncementStatus, number> {
  const live = announcements.filter((a) => isAnnouncementLive(a, now)).length;
  return {
    live,
    expired: announcements.length - live,
    all: announcements.length,
  };
}

export function filterAnnouncementsByStatus(
  announcements: AdminBroadcast[],
  status: AnnouncementStatus,
  now: Date,
): AdminBroadcast[] {
  if (status === "all") return announcements;
  const wantLive = status === "live";
  return announcements.filter((a) => isAnnouncementLive(a, now) === wantLive);
}

/** Sources present in the list, in label order, with how many each has. */
export function announcementSourceCounts(
  announcements: AdminBroadcast[],
): { source: AnnouncementSource; count: number }[] {
  const counts = new Map<AnnouncementSource, number>();
  for (const a of announcements) {
    if (a.source) counts.set(a.source, (counts.get(a.source) ?? 0) + 1);
  }
  return (Object.keys(BROADCAST_SOURCE_LABELS) as AnnouncementSource[])
    .filter((source) => counts.has(source))
    .map((source) => ({ source, count: counts.get(source) ?? 0 }));
}

export interface AnnouncementPage {
  items: AdminBroadcast[];
  page: number;
  pageCount: number;
  /** 1-based position of the first item shown, 0 when empty. */
  from: number;
  to: number;
  total: number;
}

/** Clamps `page` into range, so a shrinking list never strands the view. */
export function paginateAnnouncements(
  announcements: AdminBroadcast[],
  page: number,
  pageSize = ANNOUNCEMENTS_PAGE_SIZE,
): AnnouncementPage {
  const total = announcements.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);
  const start = (current - 1) * pageSize;
  const items = announcements.slice(start, start + pageSize);
  return {
    items,
    page: current,
    pageCount,
    from: total === 0 ? 0 : start + 1,
    to: start + items.length,
    total,
  };
}

/** "Everyone", or the target's name with its kind ("Campus"). */
export function announcementAudience(announcement: AdminBroadcast): {
  name: string;
  kind: string | null;
} {
  if (announcement.target_type === "global") {
    return { name: "Everyone", kind: null };
  }
  const kind =
    TARGET_TYPE_LABELS[announcement.target_type as TargetType] ??
    announcement.target_type;
  return { name: announcement.target_details?.name || kind, kind };
}

function exactTime(date: Date): string {
  return format(date, "MMM d, yyyy, h:mm a");
}

/**
 * Expiry as people say it: "in 6 days" / "Expired 3 days ago", plus the
 * exact time for a tooltip.
 */
export function announcementExpiry(
  announcement: Pick<AdminBroadcast, "expires_at">,
  now: Date,
): { live: boolean; short: string; sentence: string; exact: string } {
  const live = isAnnouncementLive(announcement, now);
  const expires = new Date(announcement.expires_at);
  if (Number.isNaN(expires.getTime())) {
    return { live, short: "—", sentence: "No expiry date", exact: "" };
  }
  const distance = formatDistance(expires, now, { addSuffix: true });
  return live
    ? {
        live,
        short: distance,
        sentence: `Expires ${distance}`,
        exact: exactTime(expires),
      }
    : {
        live,
        short: `Expired ${distance}`,
        sentence: `Expired ${distance}`,
        exact: exactTime(expires),
      };
}

/** "3 days ago", with the exact time for a tooltip. */
export function relativeTime(
  iso: string | undefined,
  now: Date,
): { short: string; exact: string } | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return {
    short: formatDistance(date, now, { addSuffix: true }),
    exact: exactTime(date),
  };
}
