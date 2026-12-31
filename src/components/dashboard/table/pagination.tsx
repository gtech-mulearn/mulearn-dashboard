import { Button } from "@/components/ui/button";

type Props = {
  handlePreviousClick?: () => void;
  handleNextClick?: () => void;
  currentPage: number;
  totalPages: number;
  perPage: number;
  totalCount?: number;
  currentPageCount?: number;
  /** Blocks both buttons, e.g. while the totals shown are from a previous query. */
  disabled?: boolean;
};

const DISABLED_CLASS =
  "aria-disabled:pointer-events-none aria-disabled:opacity-50";

const Pagination = ({
  handlePreviousClick,
  handleNextClick,
  currentPage,
  totalPages,
  perPage,
  totalCount,
  currentPageCount,
  disabled = false,
}: Props) => {
  const total =
    totalCount ??
    (currentPageCount != null && currentPage === totalPages
      ? (totalPages - 1) * perPage + currentPageCount
      : undefined);
  const start = (currentPage - 1) * perPage + 1;
  const end =
    totalCount !== undefined
      ? Math.min(currentPage * perPage, totalCount)
      : currentPageCount !== undefined
        ? (currentPage - 1) * perPage + currentPageCount
        : currentPage * perPage;
  const previousDisabled = disabled || currentPage <= 1;
  const nextDisabled = disabled || currentPage >= totalPages;

  return (
    <>
      {totalPages > 0 && (
        <div className="flex flex-col items-start justify-between gap-4 border-t border-border/40 pt-4 sm:flex-row sm:items-center">
          <div className="text-sm text-muted-foreground">
            Showing{" "}
            <strong className="text-foreground">
              {start} to {end}
            </strong>
            {total != null && (
              <>
                {" "}
                out of <strong className="text-foreground">{total}</strong>{" "}
                entries
              </>
            )}
          </div>
          <div className="flex w-full flex-wrap items-center justify-center gap-2 sm:w-auto sm:justify-normal">
            <Button
              variant="outline"
              onClick={previousDisabled ? undefined : handlePreviousClick}
              aria-disabled={previousDisabled}
              className={DISABLED_CLASS}
              aria-label="Go to previous page"
            >
              Previous
            </Button>

            <div className="flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-xl border border-primary/20 bg-primary/[0.06] px-4 text-sm font-semibold text-foreground">
              Page {currentPage} of {totalPages || 1}
            </div>

            <Button
              variant="default"
              onClick={nextDisabled ? undefined : handleNextClick}
              aria-disabled={nextDisabled}
              className={DISABLED_CLASS}
              aria-label="Go to next page"
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </>
  );
};

export default Pagination;
