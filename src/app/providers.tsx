"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { isClientError, queryRetry } from "@/api/query-retry";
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
        // Up to three retries, none for a 4xx, and one for a call that took too long (issue 0022).
        // A query that sets its own rule builds it with queryRetry too.
        retry: queryRetry(3, isClientError),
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
