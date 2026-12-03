"use client";

import { ExternalLink, Pencil, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  announcementAudience,
  announcementExpiry,
  relativeTime,
} from "../../lib/announcements";
import {
  type AdminBroadcast,
  BROADCAST_SOURCE_LABELS,
  isSafeRedirectUrl,
} from "../../schemas";

interface AnnouncementSheetProps {
  announcement: AdminBroadcast | null;
  now: Date;
  onOpenChange: (open: boolean) => void;
  onEdit: (announcement: AdminBroadcast) => void;
  onDelete: (announcement: AdminBroadcast) => void;
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] gap-3 py-2.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

/** Everything about one announcement, with Edit and Delete at hand. */
export function AnnouncementSheet({
  announcement: a,
  now,
  onOpenChange,
  onEdit,
  onDelete,
}: AnnouncementSheetProps) {
  return (
    <Sheet open={a !== null} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-lg">
        {a && (
          <AnnouncementDetails
            announcement={a}
            now={now}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function AnnouncementDetails({
  announcement: a,
  now,
  onEdit,
  onDelete,
}: Omit<AnnouncementSheetProps, "announcement" | "onOpenChange"> & {
  announcement: AdminBroadcast;
}) {
  const audience = announcementAudience(a);
  const expiry = announcementExpiry(a, now);
  const created = relativeTime(a.created_at, now);
  const url = a.url?.trim();

  return (
    <>
      <SheetHeader className="gap-3 border-b pr-12">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={expiry.live ? "success" : "secondary"}>
            {expiry.live ? "Live" : "Expired"}
          </Badge>
          {a.source && (
            <Badge variant="outline" className="font-normal">
              {BROADCAST_SOURCE_LABELS[a.source]}
            </Badge>
          )}
        </div>
        <SheetTitle className="text-lg leading-snug break-words">
          {a.title}
        </SheetTitle>
        <SheetDescription>
          To {audience.name} · {expiry.sentence}
        </SheetDescription>
      </SheetHeader>

      <div className="space-y-6 p-4">
        <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
          {a.description}
        </p>

        {url &&
          (isSafeRedirectUrl(url) ? (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex max-w-full items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              <ExternalLink className="h-4 w-4 shrink-0" />
              <span className="truncate">{url}</span>
            </a>
          ) : (
            <p className="text-sm break-all text-muted-foreground">
              Link: {url}
            </p>
          ))}

        <dl className="divide-y rounded-lg border px-4">
          <Detail label="Audience">
            {audience.name}
            {audience.kind && (
              <span className="text-muted-foreground"> · {audience.kind}</span>
            )}
          </Detail>
          <Detail label="Expires">
            <span title={expiry.exact}>{expiry.sentence}</span>
            {expiry.exact && (
              <span className="block text-xs text-muted-foreground">
                {expiry.exact}
              </span>
            )}
          </Detail>
          <Detail label="Created">
            {a.created_by_name || "—"}
            {created && (
              <span
                className="block text-xs text-muted-foreground"
                title={created.exact}
              >
                {created.short}
              </span>
            )}
          </Detail>
        </dl>
      </div>

      <SheetFooter className="flex-row justify-end border-t">
        <Button
          variant="ghost"
          className="bg-none bg-clip-border text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={() => onDelete(a)}
        >
          <Trash2 className="h-4 w-4" />
          Delete
        </Button>
        <Button onClick={() => onEdit(a)}>
          <Pencil className="h-4 w-4" />
          Edit
        </Button>
      </SheetFooter>
    </>
  );
}
