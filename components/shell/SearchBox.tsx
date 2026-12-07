"use client";

import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { useQuery } from "@tanstack/react-query";
import { ClipboardPaste, Loader2, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ApiTag } from "@/components/api/ApiTag";
import { TokenRow } from "@/components/token/TokenRow";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { fetchJson } from "@/lib/client/api";
import type { SearchResponse } from "@/lib/search/types";
import { cn } from "@/lib/utils";

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/** Search field + live results. Paste a mint to jump straight to it. */
function SearchPanel({
  autoFocus,
  onDone,
  compact,
}: {
  autoFocus?: boolean;
  onDone?: () => void;
  compact?: boolean;
}) {
  const router = useRouter();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const query = useDebounced(q.trim(), 280);
  const { data, isFetching, isError } = useQuery({
    queryKey: ["search", query],
    queryFn: () => fetchJson<SearchResponse>(`/api/search?q=${encodeURIComponent(query)}`),
    enabled: query.length >= 2,
    staleTime: 30_000,
  });

  // "/" focuses search from anywhere (desktop field only).
  useEffect(() => {
    if (!compact) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && !isTyping(e.target) && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [compact]);

  const go = (href: string) => {
    setOpen(false);
    setQ("");
    onDone?.();
    router.push(href);
  };
  const submit = () => {
    if (data?.directMint) go(`/token/${data.directMint}`);
    else if (data?.results[0]) go(`/token/${data.results[0].mint}?pool=${data.results[0].poolAddress}`);
  };
  const paste = async () => {
    try {
      const text = (await navigator.clipboard.readText()).trim().slice(0, 64);
      setQ(text);
      setOpen(true);
      inputRef.current?.focus();
    } catch {
      inputRef.current?.focus();
    }
  };

  const showList = (open || !compact) && query.length >= 2;
  return (
    <div className="relative w-full">
      <div className="bg-surface focus-within:ring-honey/60 flex h-11 items-center gap-2 rounded-2xl px-3 ring-1 ring-white/[0.08]">
        {isFetching ? (
          <Loader2 className="text-muted-foreground size-4 shrink-0 animate-spin" aria-hidden />
        ) : (
          <Search className="text-muted-foreground size-4 shrink-0" aria-hidden />
        )}
        <input
          ref={inputRef}
          value={q}
          autoFocus={autoFocus}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
            if (e.key === "Escape") (e.target as HTMLInputElement).blur();
          }}
          placeholder="Search token or paste address"
          aria-label="Search tokens by name, symbol or address"
          aria-controls={listId}
          aria-expanded={showList}
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-[15px] outline-none"
        />
        {q ? (
          <button
            type="button"
            onClick={() => setQ("")}
            aria-label="Clear search"
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" aria-hidden />
          </button>
        ) : (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => void paste()}
            className="text-muted-foreground hover:text-foreground flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium ring-1 ring-white/10"
          >
            Paste <ClipboardPaste className="size-3.5" aria-hidden />
          </button>
        )}
        {compact && (
          <kbd
            className="text-muted-foreground hidden rounded-md px-1.5 py-0.5 text-xs ring-1 ring-white/10 lg:block"
            aria-hidden
          >
            /
          </kbd>
        )}
      </div>

      {showList && (
        <div
          id={listId}
          role="listbox"
          className={cn(
            "bg-popover z-50 mt-2 max-h-[60dvh] overflow-y-auto rounded-2xl p-1.5 ring-1 ring-white/10",
            compact && "absolute inset-x-0 shadow-2xl shadow-black/60",
          )}
        >
          {isError ? (
            <p className="text-muted-foreground px-3 py-4 text-sm">Search is busy. Try again in a moment.</p>
          ) : data && data.query === query ? (
            <>
              {data.directMint && !data.results.some((r) => r.mint === data.directMint) && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => go(`/token/${data.directMint}`)}
                  className="w-full rounded-xl px-3 py-2.5 text-left text-sm hover:bg-white/5"
                >
                  Open token <span className="font-mono">{data.directMint.slice(0, 6)}…</span>
                </button>
              )}
              {data.results.length === 0 && !data.directMint && (
                <p className="text-muted-foreground px-3 py-4 text-sm">No Solana tokens match “{query}”.</p>
              )}
              {data.results.map((r) => (
                <div
                  key={r.poolAddress}
                  role="option"
                  aria-selected={false}
                  onMouseDown={(e) => e.preventDefault()}
                >
                  <TokenRow
                    {...r}
                    figureUsd={r.liquidityUsd}
                    figureLabel="Liquidity"
                    onNavigate={() => go(`/token/${r.mint}?pool=${r.poolAddress}`)}
                  />
                </div>
              ))}
              <div className="m-2 flex flex-wrap items-center justify-between gap-2">
                <ApiTag section="search" />
                <CoinGeckoAttribution />
              </div>
            </>
          ) : (
            <p className="text-muted-foreground px-3 py-4 text-sm">Searching…</p>
          )}
        </div>
      )}
    </div>
  );
}

/** Desktop: inline field. Mobile: an icon that opens a full-width search sheet. */
export function SearchBox({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className={cn("hidden w-full max-w-md md:block", className)}>
        <SearchPanel compact />
      </div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search tokens"
        className="bg-surface text-muted-foreground hover:text-foreground grid size-10 place-items-center rounded-full ring-1 ring-white/[0.08] md:hidden"
      >
        <Search className="size-[18px]" aria-hidden />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="top-4 max-w-[calc(100%-1.5rem)] translate-y-0 p-3 sm:max-w-md">
          <DialogTitle className="sr-only">Search tokens</DialogTitle>
          <SearchPanel autoFocus onDone={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}
