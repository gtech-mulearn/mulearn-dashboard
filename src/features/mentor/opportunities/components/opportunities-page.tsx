"use client";

import { Pencil, Plus, Search, Send, Trash2, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import Pagination from "@/components/dashboard/table/pagination";
import Table from "@/components/dashboard/table/Table";
import THead from "@/components/dashboard/table/Thead";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { StateDisplay } from "@/components/ui/state-display";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  useCloseOpportunity,
  useDeleteOpportunity,
  useOpportunities,
  usePublishOpportunity,
} from "../hooks/use-opportunities";
import type { Opportunity } from "../schemas";
import { OpportunityFormDialog } from "./opportunity-form-dialog";

const STATUS_BADGE: Record<
  string,
  "default" | "secondary" | "destructive" | "outline"
> = {
  PUBLISHED: "default",
  DRAFT: "secondary",
  CLOSED: "outline",
  ARCHIVED: "outline",
};

// Server default page size (opportunities.api.ts / schemas per_page).
const PER_PAGE = 10;

const COLUMNS = [
  { column: "title", Label: "Title", isSortable: false },
  { column: "type", Label: "Type", isSortable: false },
  { column: "status", Label: "Status", isSortable: false },
  { column: "ends_at", Label: "Ends At", isSortable: false },
];

function OpportunityTable({
  items,
  isLoading,
  page,
  totalPages,
  onPageChange,
  onEdit,
  onDelete,
  onPublish,
  onClose,
  isPublishing,
  isClosing,
}: {
  items: Opportunity[] | undefined;
  isLoading: boolean;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onEdit: (o: Opportunity) => void;
  onDelete: (o: Opportunity) => void;
  onPublish: (o: Opportunity) => void;
  onClose: (o: Opportunity) => void;
  isPublishing: boolean;
  isClosing: boolean;
}) {
  // List shrank under the current page (e.g. last row on the last page was
  // closed): step back to a valid page instead of stranding the user.
  useEffect(() => {
    if (!isLoading && items && page > totalPages) {
      onPageChange(Math.max(1, totalPages));
    }
  }, [isLoading, items, page, totalPages, onPageChange]);

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  if (!items || items.length === 0) {
    return <StateDisplay variant="no-results" size="sm" className="min-h-50" />;
  }

  return (
    <Table
      rows={items.map((o) => ({ id: o.id }))}
      page={page}
      perPage={PER_PAGE}
      columnOrder={COLUMNS}
      id={["id"]}
      customCellRender={(column, row) => {
        const o = items.find((i) => i.id === row.id);
        if (!o) return null;
        if (column === "title") {
          return (
            <div className="font-medium">
              {o.title}
              {o.ig_name && (
                <p className="text-xs font-normal text-muted-foreground">
                  {o.ig_name}
                </p>
              )}
            </div>
          );
        }
        if (column === "type") return <Badge variant="outline">{o.type}</Badge>;
        if (column === "status") {
          return (
            <Badge variant={STATUS_BADGE[o.status] ?? "secondary"}>
              {o.status}
            </Badge>
          );
        }
        if (column === "ends_at") {
          return (
            <span className="text-sm text-muted-foreground">
              {o.ends_at ? new Date(o.ends_at).toLocaleDateString() : "—"}
            </span>
          );
        }
        return null;
      }}
      customActionRender={(row) => {
        const o = items.find((i) => i.id === row.id);
        if (!o) return null;
        return (
          <div className="flex items-center justify-end gap-1">
            {o.status === "DRAFT" ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-success hover:bg-success/10 hover:text-success dark:hover:bg-success/20"
                    onClick={() => onPublish(o)}
                    disabled={isPublishing}
                    aria-label="Publish"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Publish Opportunity</TooltipContent>
              </Tooltip>
            ) : o.status === "PUBLISHED" ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-warning hover:bg-warning/10 hover:text-warning dark:hover:bg-warning/20"
                    onClick={() => onClose(o)}
                    disabled={isClosing}
                    aria-label="Close"
                  >
                    <XCircle className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Close Opportunity</TooltipContent>
              </Tooltip>
            ) : (
              <div className="h-8 w-8 shrink-0" />
            )}

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-brand-blue hover:bg-brand-blue/10 hover:text-brand-blue dark:hover:bg-brand-blue/20"
                  onClick={() => onEdit(o)}
                  aria-label="Edit Opportunity"
                >
                  <Pencil className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Edit Opportunity</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-destructive hover:bg-destructive/10"
                  onClick={() => onDelete(o)}
                  aria-label="Archive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Archive Opportunity</TooltipContent>
            </Tooltip>
          </div>
        );
      }}
    >
      <THead columnOrder={COLUMNS} onIconClick={() => {}} action />
      {totalPages > 1 && (
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          perPage={PER_PAGE}
          currentPageCount={items.length}
          handlePreviousClick={() => onPageChange(Math.max(1, page - 1))}
          handleNextClick={() => onPageChange(page + 1)}
        />
      )}
    </Table>
  );
}

export function OpportunitiesPage() {
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpportunity, setEditOpportunity] = useState<Opportunity | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<Opportunity | null>(null);

  const [search, setSearch] = useState("");
  const [publishedPage, setPublishedPage] = useState(1);
  const [closedPage, setClosedPage] = useState(1);
  const [archivedPage, setArchivedPage] = useState(1);
  const [allPage, setAllPage] = useState(1);

  const {
    data: published,
    isLoading: publishedLoading,
    error: publishedError,
  } = useOpportunities({
    page: publishedPage,
    search: search || undefined,
    status: "PUBLISHED",
  });

  const {
    data: closed,
    isLoading: closedLoading,
    error: closedError,
  } = useOpportunities({
    page: closedPage,
    search: search || undefined,
    status: "CLOSED",
  });

  const {
    data: archived,
    isLoading: archivedLoading,
    error: archivedError,
  } = useOpportunities({
    page: archivedPage,
    search: search || undefined,
    status: "ARCHIVED",
  });

  const {
    data: all,
    isLoading: allLoading,
    error: allError,
  } = useOpportunities({
    page: allPage,
    search: search || undefined,
  });

  const { mutate: deleteOpp, isPending: isDeleting } = useDeleteOpportunity();
  const { mutate: publishOpp, isPending: isPublishing } =
    usePublishOpportunity();
  const { mutate: closeOpp, isPending: isClosing } = useCloseOpportunity();

  useEffect(() => {
    if (publishedError) {
      toast.error("Failed to load published opportunities.");
    }
  }, [publishedError]);

  useEffect(() => {
    if (closedError) {
      toast.error("Failed to load closed opportunities.");
    }
  }, [closedError]);

  useEffect(() => {
    if (archivedError) {
      toast.error("Failed to load archived opportunities.");
    }
  }, [archivedError]);

  useEffect(() => {
    if (allError) {
      toast.error("Failed to load opportunities.");
    }
  }, [allError]);

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-6">
        <div
          className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
          data-tour-id="page:mentor-opportunities:header"
        >
          <h1 className="text-2xl font-bold">Opportunities</h1>
          <div className="flex items-center gap-3">
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search opportunities..."
                className="pl-9"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPublishedPage(1);
                  setClosedPage(1);
                  setArchivedPage(1);
                  setAllPage(1);
                }}
              />
            </div>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              New Opportunity
            </Button>
          </div>
        </div>

        <Tabs defaultValue="all">
          <TabsList data-tour-id="page:mentor-opportunities:tabs">
            <TabsTrigger value="published">
              Published
              {published?.data && published.data.length > 0 && (
                <Badge variant="secondary" className="ml-2">
                  {published.data.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="closed">Closed</TabsTrigger>
            <TabsTrigger value="archived">Archived</TabsTrigger>
            <TabsTrigger value="all">All</TabsTrigger>
          </TabsList>

          <TabsContent value="published" className="mt-4">
            <OpportunityTable
              items={published?.data}
              isLoading={publishedLoading}
              page={publishedPage}
              totalPages={published?.totalPages ?? 1}
              onPageChange={setPublishedPage}
              onEdit={setEditOpportunity}
              onDelete={setDeleteTarget}
              onPublish={(o) => publishOpp(o.id)}
              onClose={(o) => closeOpp(o.id)}
              isPublishing={isPublishing}
              isClosing={isClosing}
            />
          </TabsContent>

          <TabsContent value="closed" className="mt-4">
            <OpportunityTable
              items={closed?.data}
              isLoading={closedLoading}
              page={closedPage}
              totalPages={closed?.totalPages ?? 1}
              onPageChange={setClosedPage}
              onEdit={setEditOpportunity}
              onDelete={setDeleteTarget}
              onPublish={(o) => publishOpp(o.id)}
              onClose={(o) => closeOpp(o.id)}
              isPublishing={isPublishing}
              isClosing={isClosing}
            />
          </TabsContent>

          <TabsContent value="archived" className="mt-4">
            <OpportunityTable
              items={archived?.data}
              isLoading={archivedLoading}
              page={archivedPage}
              totalPages={archived?.totalPages ?? 1}
              onPageChange={setArchivedPage}
              onEdit={setEditOpportunity}
              onDelete={setDeleteTarget}
              onPublish={(o) => publishOpp(o.id)}
              onClose={(o) => closeOpp(o.id)}
              isPublishing={isPublishing}
              isClosing={isClosing}
            />
          </TabsContent>

          <TabsContent
            value="all"
            className="mt-4"
            data-tour-id="page:mentor-opportunities:list"
          >
            <OpportunityTable
              items={all?.data}
              isLoading={allLoading}
              page={allPage}
              totalPages={all?.totalPages ?? 1}
              onPageChange={setAllPage}
              onEdit={setEditOpportunity}
              onDelete={setDeleteTarget}
              onPublish={(o) => publishOpp(o.id)}
              onClose={(o) => closeOpp(o.id)}
              isPublishing={isPublishing}
              isClosing={isClosing}
            />
          </TabsContent>
        </Tabs>

        <OpportunityFormDialog open={createOpen} onOpenChange={setCreateOpen} />

        <OpportunityFormDialog
          opportunity={editOpportunity ?? undefined}
          open={!!editOpportunity}
          onOpenChange={(v) => !v && setEditOpportunity(null)}
        />

        <ConfirmDialog
          open={!!deleteTarget}
          onOpenChange={(v) => !v && setDeleteTarget(null)}
          title="Archive Opportunity"
          description={`Archive "${deleteTarget?.title}"? This opportunity will be moved to ARCHIVED.`}
          onConfirm={() => {
            if (deleteTarget) {
              deleteOpp(deleteTarget.id, {
                onSuccess: () => setDeleteTarget(null),
              });
            }
          }}
          isPending={isDeleting}
          confirmLabel="Archive"
        />
      </div>
    </TooltipProvider>
  );
}
