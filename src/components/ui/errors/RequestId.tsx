"use client";

import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { copyText, getRequestId } from "@/hooks/use-get-error";
import { cn } from "@/lib/utils";

interface RequestIdProps {
  error: unknown;
  /** "inline" shows the first 8 characters in one compact row; the whole id is copied either way. */
  variant?: "block" | "inline";
  className?: string;
}

/**
 * "Request id: <id>" with a copy button, for an ApiError that carries the backend's request id
 * (issue 0019), so support can find the request in the logs. Renders nothing otherwise.
 */
export function RequestId({
  error,
  variant = "block",
  className,
}: RequestIdProps) {
  const requestId = getRequestId(error);
  if (!requestId) return null;

  const shown = variant === "inline" ? requestId.slice(0, 8) : requestId;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs text-muted-foreground",
        className,
      )}
    >
      <span title={requestId} className="font-mono break-all">
        Request id: {shown}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-6 w-6 shrink-0"
        aria-label="Copy request id"
        onClick={() => {
          void copyText(requestId, "Request id copied");
        }}
      >
        <Copy className="h-3 w-3" />
      </Button>
    </span>
  );
}
