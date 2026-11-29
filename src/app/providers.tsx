"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { ApiError } from "@/api/errors";
import { listenForSignOut } from "@/lib/auth";

const ReactQueryDevtools =
  process.env.NODE_ENV === "development"
    ? dynamic(() =>
        import("@tanstack/react-query-devtools").then(
          (mod) => mod.ReactQueryDevtools,
        ),
      )
    : () => null;

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          // A call that took too long is retried once, not three times: each try can take up to
          // the client's limit (src/api/client.ts), 12 s or more (issue 0022).
          if (error instanceof ApiError && error.kind === "timeout") {
            return failureCount < 1;
          }
          const status =
            error && typeof error === "object" && "status" in error
              ? (error as { status: number }).status
              : undefined;
          if (status && status >= 400 && status < 500) {
            return false;
          }
          return failureCount < 3;
        },
      },
      // Mutations never retry on their own (TanStack's default), a timed-out one included.
      mutations: {},
    },
  });
}

interface ProvidersProps {
  children: ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  const [queryClient] = useState(makeQueryClient);

  // When another tab signs out, or its token refresh is refused, sign this tab out too (ADR-010).
  useEffect(() => listenForSignOut(), []);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}
