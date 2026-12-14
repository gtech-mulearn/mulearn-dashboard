"use client";

import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { copyText, getRequestId } from "@/hooks/use-get-error";
import { cn } from "@/lib/utils";

interface RequestIdProps {
  error: unknown;
  /**
   * "inline" shows only the last INLINE_CHARACTERS characters, in one compact row; screen readers,
   * the tooltip and the copy button get the whole id.
   */
  variant?: "block" | "inline";
  className?: string;
}

/**
 * Backend ids are "req_" + a UUIDv7 in hex. Its start is the timestamp, the same for every request
 * in the same weeks; its end is random, so the last characters tell one request from another.
 */
const INLINE_CHARACTERS = 8;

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

  const shorten = variant === "inline" && requestId.length > INLINE_CHARACTERS;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs text-muted-foreground",
        className,
      )}
    >
      <span title={requestId} className="font-mono break-all">
        Request id:{" "}
        {shorten ? (
          <>
            <span aria-hidden="true">
              …{requestId.slice(-INLINE_CHARACTERS)}
            </span>
            <span className="sr-only">{requestId}</span>
          </>
        ) : (
          requestId
        )}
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
