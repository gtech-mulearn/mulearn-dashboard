"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Input } from "@/components/ui/input";

export interface ManagementEntry {
  id: string;
  kind: "module" | "section";
  title: string;
  description: string;
  href: string;
  /** Pre-rendered card (server side, so icons need no serialising). */
  node: ReactNode;
}

interface ManagementSearchProps {
  entries: ManagementEntry[];
  /** Show the search box; hidden for users with only a few modules. */
  searchable: boolean;
}

// Lower is better. Title matches beat description matches.
function rank(entry: ManagementEntry, tokens: string[]): number | null {
  const title = entry.title.toLowerCase();
  const text = `${title} ${entry.description.toLowerCase()}`;
  if (!tokens.every((token) => text.includes(token))) return null;
  if (title.startsWith(tokens[0])) return 0;
  if (tokens.every((token) => title.includes(token))) return 1;
  return 2;
}

export function ManagementSearch({
  entries,
  searchable,
}: ManagementSearchProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");

  // "/" jumps to the search box unless the user is already typing somewhere.
  useEffect(() => {
    if (!searchable) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;
      if (event.key === "/" && !typing) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchable]);

  const tokens = useMemo(
    () => query.toLowerCase().split(/\s+/).filter(Boolean),
    [query],
  );
  const searching = searchable && tokens.length > 0;

  const results = useMemo(() => {
    if (!searching) return [];
    return entries
      .map((entry) => ({ entry, score: rank(entry, tokens) }))
      .filter(
        (r): r is { entry: ManagementEntry; score: number } => r.score !== null,
      )
      .sort((a, b) => a.score - b.score)
      .map((r) => r.entry);
  }, [entries, tokens, searching]);

  const modules = searching
    ? results.filter((e) => e.kind === "module")
    : entries.filter((e) => e.kind === "module");
  const sections = results.filter((e) => e.kind === "section");

  // A module that matches best opens first, otherwise the best section.
  const first = results[0];

  return (
    <div className="space-y-6">
      {searchable && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && first) router.push(first.href);
              if (event.key === "Escape") setQuery("");
            }}
            placeholder="Jump to a module or page…"
            aria-label="Search management modules and pages"
            className="pl-9"
          />
        </div>
      )}

      {searching && results.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nothing matches &ldquo;{query.trim()}&rdquo;.
        </p>
      ) : (
        <>
          {modules.length > 0 && (
            <section className="space-y-3">
              {searching && (
                <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Modules
                </h2>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {modules.map((entry) => (
                  <div key={entry.id}>{entry.node}</div>
                ))}
              </div>
            </section>
          )}
          {sections.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Pages
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {sections.map((entry) => (
                  <div key={entry.id}>{entry.node}</div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
