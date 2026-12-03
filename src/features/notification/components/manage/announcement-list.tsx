"use client";

import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import type { KeyboardEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  announcementAudience,
  announcementExpiry,
  relativeTime,
} from "../../lib/announcements";
import { type AdminBroadcast, BROADCAST_SOURCE_LABELS } from "../../schemas";

interface AnnouncementListProps {
  announcements: AdminBroadcast[];
  now: Date;
  onOpen: (announcement: AdminBroadcast) => void;
  onEdit: (announcement: AdminBroadcast) => void;
  onDelete: (announcement: AdminBroadcast) => void;
}

/**
 * One row per announcement. The whole row opens its details; Edit and
 * Delete also sit in the row's menu. Narrow screens fold the audience and
 * expiry under the title instead of dropping them.
 */
export function AnnouncementList({
  announcements,
  now,
  onOpen,
  onEdit,
  onDelete,
}: AnnouncementListProps) {
  return (
    <Table className="table-fixed">
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="pl-6">Announcement</TableHead>
          <TableHead className="hidden w-[26%] md:table-cell">
            Audience
          </TableHead>
          <TableHead className="hidden w-44 sm:table-cell">Expires</TableHead>
          <TableHead className="hidden w-44 lg:table-cell">Created</TableHead>
          <TableHead className="w-14 pr-6">
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {announcements.map((a) => (
          <AnnouncementRow
            key={a.id}
            announcement={a}
            now={now}
            onOpen={onOpen}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </TableBody>
    </Table>
  );
}

function AnnouncementRow({
  announcement: a,
  now,
  onOpen,
  onEdit,
  onDelete,
}: {
  announcement: AdminBroadcast;
} & Omit<AnnouncementListProps, "announcements">) {
  const audience = announcementAudience(a);
  const expiry = announcementExpiry(a, now);
  const created = relativeTime(a.created_at, now);

  function handleKeyDown(e: KeyboardEvent<HTMLTableRowElement>) {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpen(a);
    }
  }

  return (
    <TableRow
      className="cursor-pointer"
      tabIndex={0}
      aria-label={`Open ${a.title}`}
      onClick={() => onOpen(a)}
      onKeyDown={handleKeyDown}
    >
      <TableCell className="py-3 pl-6 whitespace-normal">
        <p className="truncate font-medium">{a.title}</p>
        <p className="truncate text-sm text-muted-foreground">
          {a.description}
        </p>
        <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          {a.source && (
            <Badge variant="outline" className="text-xs font-normal">
              {BROADCAST_SOURCE_LABELS[a.source]}
            </Badge>
          )}
          {/* Narrow screens: audience (and, on phones, expiry) under the
              title, the expiry never cut off by a long audience name. */}
          <span className="flex min-w-0 basis-full items-center gap-1 text-xs text-muted-foreground sm:basis-auto md:hidden">
            <span className="truncate">{audience.name}</span>
            <span className="shrink-0 sm:hidden">· {expiry.short}</span>
          </span>
        </div>
      </TableCell>
      <TableCell className="hidden py-3 whitespace-normal md:table-cell">
        <p className="truncate text-sm" title={audience.name}>
          {audience.name}
        </p>
        {audience.kind && (
          <p className="text-xs text-muted-foreground">{audience.kind}</p>
        )}
      </TableCell>
      <TableCell className="hidden py-3 whitespace-nowrap sm:table-cell">
        <span
          title={expiry.exact}
          className={cn(
            "text-sm",
            expiry.live ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {expiry.short}
        </span>
      </TableCell>
      <TableCell className="hidden py-3 whitespace-normal lg:table-cell">
        <p className="truncate text-sm">{a.created_by_name}</p>
        {created && (
          <p className="text-xs text-muted-foreground" title={created.exact}>
            {created.short}
          </p>
        )}
      </TableCell>
      <TableCell className="py-3 pr-6 text-right">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-md bg-none bg-clip-border text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label={`Actions for ${a.title}`}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
            <DropdownMenuItem onSelect={() => onEdit(a)}>
              <Pencil />
              Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => onDelete(a)}
            >
              <Trash2 />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
}
