"use client";

import { Megaphone, MoreHorizontal, Search, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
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
import { cn } from "@/lib/utils";
import {
  useAdminBroadcasts,
  useDeleteAllBroadcasts,
  useDeleteBroadcast,
} from "../../hooks";
import {
  ANNOUNCEMENT_STATUS_LABELS,
  ANNOUNCEMENT_STATUSES,
  type AnnouncementSourceFilter,
  type AnnouncementStatus,
  announcementSourceCounts,
  countAnnouncementsByStatus,
  DEFAULT_ANNOUNCEMENT_FILTERS,
  filterAnnouncementsByStatus,
  paginateAnnouncements,
  scopeAnnouncements,
} from "../../lib/announcements";
import { type AdminBroadcast, BROADCAST_SOURCE_LABELS } from "../../schemas";
import { AdminBroadcastDialog } from "./admin-broadcast-dialog";
import { AnnouncementList } from "./announcement-list";
import { AnnouncementSheet } from "./announcement-sheet";
import { BroadcastFormDialog } from "./broadcast-form-dialog";

const SKELETON_ROWS = ["sk-1", "sk-2", "sk-3", "sk-4", "sk-5"];
const CLOCK_TICK_MS = 60_000;

/**
 * Announcements tab: live ones first, with search, status and source
 * filters, paging, and a detail sheet per announcement.
 */
export function AnnouncementsPanel() {
  const { data, dataUpdatedAt, isLoading, isError, error, refetch } =
    useAdminBroadcasts();
  const { mutate: deleteAll, isPending: isDeletingAll } =
    useDeleteAllBroadcasts();
  const { mutate: deleteOne, isPending: isDeletingOne } = useDeleteBroadcast();

  const [status, setStatus] = useState<AnnouncementStatus>(
    DEFAULT_ANNOUNCEMENT_FILTERS.status,
  );
  const [source, setSource] = useState<AnnouncementSourceFilter>(
    DEFAULT_ANNOUNCEMENT_FILTERS.source,
  );
  const [query, setQuery] = useState(DEFAULT_ANNOUNCEMENT_FILTERS.query);
  const [page, setPage] = useState(1);

  const [composing, setComposing] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminBroadcast | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AdminBroadcast | null>(
    null,
  );
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  // Frozen when the dialog opens so the title doesn't change under the admin.
  const [deleteAllCount, setDeleteAllCount] = useState(0);

  // One clock for counts, rows and the sheet, so they always agree. It
  // ticks each minute and on every refetch: the list doesn't poll, so an
  // announcement that expires while the tab is open still moves to Expired.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), CLOCK_TICK_MS);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    if (dataUpdatedAt) setNow(new Date());
  }, [dataUpdatedAt]);
  const all = data ?? [];
  const scoped = scopeAnnouncements(all, { source, query });
  const counts = countAnnouncementsByStatus(scoped, now);
  const visible = filterAnnouncementsByStatus(scoped, status, now);
  const current = paginateAnnouncements(visible, page);
  const sources = announcementSourceCounts(all);
  const opened = openId ? (all.find((a) => a.id === openId) ?? null) : null;
  const narrowed = source !== "all" || query.trim() !== "";

  function update(apply: () => void) {
    apply();
    setPage(1);
  }

  function resetFilters() {
    setStatus(DEFAULT_ANNOUNCEMENT_FILTERS.status);
    setSource(DEFAULT_ANNOUNCEMENT_FILTERS.source);
    setQuery(DEFAULT_ANNOUNCEMENT_FILTERS.query);
    setPage(1);
  }

  function renderBody() {
    if (isLoading) {
      return (
        <div className="space-y-3 p-6">
          {SKELETON_ROWS.map((id) => (
            <Skeleton key={id} className="h-12 w-full rounded-md" />
          ))}
        </div>
      );
    }
    if (isError) {
      return (
        <div className="p-6">
          <QueryErrorState
            title="Couldn't load announcements."
            error={error}
            onRetry={() => refetch()}
          />
        </div>
      );
    }
    if (all.length === 0) {
      return (
        <StateDisplay
          variant="no-results"
          title="No announcements yet"
          description="Announcements show in the notification bell for everyone they reach, until they expire."
          action={
            <Button size="sm" onClick={() => setComposing(true)}>
              <Megaphone className="h-4 w-4" />
              New announcement
            </Button>
          }
        />
      );
    }
    if (visible.length === 0) {
      if (narrowed) {
        return (
          <StateDisplay
            variant="no-results"
            title="No announcements match"
            description={
              status !== "all" && counts.all > 0
                ? `${counts.all.toLocaleString()} ${status === "live" ? "expired" : "live"} ${counts.all === 1 ? "one matches" : "ones match"}.`
                : "Try another word, or clear the filters."
            }
            action={
              <>
                {status !== "all" && counts.all > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => update(() => setStatus("all"))}
                  >
                    Show all
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  Clear filters
                </Button>
              </>
            }
          />
        );
      }
      return status === "live" ? (
        <StateDisplay
          variant="no-results"
          title="Nothing live right now"
          description={`${counts.expired.toLocaleString()} expired ${counts.expired === 1 ? "announcement is" : "announcements are"} hidden.`}
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => update(() => setStatus("expired"))}
            >
              Show expired
            </Button>
          }
        />
      ) : (
        <StateDisplay variant="no-results" title="Nothing has expired yet" />
      );
    }
    return (
      <AnnouncementList
        announcements={current.items}
        now={now}
        onOpen={(a) => setOpenId(a.id)}
        onEdit={setEditing}
        onDelete={setPendingDelete}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Shown in the notification bell, on the web and in the app, until they
          expire.
        </p>
        <Button
          id="admin-dispatch-broadcast-btn"
          className="self-start sm:self-auto"
          onClick={() => setComposing(true)}
        >
          <Megaphone className="h-4 w-4" />
          New announcement
        </Button>
      </div>

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-center">
          <fieldset
            aria-label="Status"
            className="inline-flex h-9 w-fit items-center rounded-lg bg-muted p-[3px]"
          >
            {ANNOUNCEMENT_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={status === s}
                onClick={() => update(() => setStatus(s))}
                className={cn(
                  "inline-flex h-full items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                  status === s
                    ? "bg-background text-foreground shadow-sm dark:bg-input"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {ANNOUNCEMENT_STATUS_LABELS[s]}
                {!isLoading && (
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {counts[s].toLocaleString()}
                  </span>
                )}
              </button>
            ))}
          </fieldset>

          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center lg:justify-end">
            <div className="relative sm:max-w-xs sm:flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={query}
                onChange={(e) => update(() => setQuery(e.target.value))}
                placeholder="Search title, audience or creator"
                aria-label="Search announcements"
                className="pl-9"
              />
            </div>
            <div className="flex items-center gap-2">
              <Select
                value={source}
                onValueChange={(v) =>
                  update(() => setSource(v as AnnouncementSourceFilter))
                }
              >
                <SelectTrigger
                  className="w-full sm:w-44"
                  aria-label="Created by"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All sources</SelectItem>
                  {sources.map(({ source: s, count }) => (
                    <SelectItem key={s} value={s}>
                      {BROADCAST_SOURCE_LABELS[s]} ({count.toLocaleString()})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {all.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="shrink-0 rounded-md border border-input bg-none bg-clip-border text-muted-foreground hover:bg-muted hover:text-foreground"
                      aria-label="More actions"
                      disabled={isDeletingAll}
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={() => {
                        setDeleteAllCount(all.length);
                        setConfirmDeleteAll(true);
                      }}
                    >
                      <Trash2 />
                      Delete all announcements…
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>
        </div>

        {renderBody()}

        {!isLoading && !isError && current.total > 0 && (
          <div className="flex items-center justify-between gap-3 border-t px-6 py-3">
            <p className="text-sm text-muted-foreground tabular-nums">
              {current.from.toLocaleString()}–{current.to.toLocaleString()} of{" "}
              {current.total.toLocaleString()}
            </p>
            {current.pageCount > 1 && (
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={current.page <= 1}
                  onClick={() => setPage(current.page - 1)}
                >
                  Prev
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={current.page >= current.pageCount}
                  onClick={() => setPage(current.page + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        )}
      </Card>

      <AnnouncementSheet
        announcement={opened}
        now={now}
        onOpenChange={(open) => {
          if (!open) setOpenId(null);
        }}
        onEdit={setEditing}
        onDelete={setPendingDelete}
      />

      <AdminBroadcastDialog
        open={composing}
        onOpenChange={setComposing}
        // Show what was sent: it is the newest live announcement.
        onSent={resetFilters}
      />

      {editing && (
        <BroadcastFormDialog
          open
          onOpenChange={(open) => {
            if (!open) setEditing(null);
          }}
          editTarget={editing}
        />
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title="Delete this announcement?"
        description={
          pendingDelete
            ? `"${pendingDelete.title}" will be removed for everyone it reached. This can't be undone.`
            : ""
        }
        variant="destructive"
        confirmLabel="Delete"
        isPending={isDeletingOne}
        onConfirm={() => {
          if (!pendingDelete) return;
          const id = pendingDelete.id;
          deleteOne(id, {
            onSuccess: () => {
              setPendingDelete(null);
              if (openId === id) setOpenId(null);
            },
          });
        }}
      />

      <ConfirmDialog
        open={confirmDeleteAll}
        onOpenChange={setConfirmDeleteAll}
        title={`Delete all ${deleteAllCount} ${deleteAllCount === 1 ? "announcement" : "announcements"}?`}
        description="This includes ones the system created for learning circles, projects and events. This can't be undone."
        variant="destructive"
        confirmLabel="Delete all"
        isPending={isDeletingAll}
        onConfirm={() =>
          deleteAll(undefined, {
            onSuccess: () => {
              setConfirmDeleteAll(false);
              setOpenId(null);
            },
          })
        }
      />
    </div>
  );
}
