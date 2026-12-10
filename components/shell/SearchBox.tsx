"use client";

import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { useQuery } from "@tanstack/react-query";
import { ClipboardPaste, Loader2, Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ApiTag } from "@/components/api/ApiTag";
import { SafetyBadge } from "@/components/safety/SafetyBadge";
import { TokenAvatar } from "@/components/token/TokenAvatar";
import { AssetTitle } from "@/components/ui/AssetTitle";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { fetchJson } from "@/lib/client/api";
import { useMoney } from "@/lib/client/rates";
import { ADDRESS_EXAMPLE } from "@/lib/search/examples";
import { classifyQuery } from "@/lib/search/rank";
import type { SearchClass, SearchItem, SearchResponse } from "@/lib/search/types";
import { cn } from "@/lib/utils";

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
function subscribeReduced(on: () => void) {
  const mq = window.matchMedia(REDUCED_QUERY);
  mq.addEventListener("change", on);
  return () => mq.removeEventListener("change", on);
}
function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED_QUERY).matches,
    () => false,
  );
}

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/** Shown on its own in the rotation, never after "try". */
const ADDRESS_LINE = "Or paste a Solana address";
const STATIC_PLACEHOLDER = "Search memes, stocks, ETFs, gold — anything on Solana";
const STATIC_PLACEHOLDER_SHORT = "Search memes, stocks, ETFs, gold";
const EMPTY_TEXT =
  "Not on Solana (yet). Tailswipe covers memes, long-tail tokens, stocks, ETFs, commodities and pre-IPO tokens on Solana.";
const EVM_TEXT = "That's an Ethereum-style address. Tailswipe is Solana-only.";
const INVALID_TEXT = "That doesn't look like a Solana address.";
const ROTATE_MS = 2_500;
const FADE_MS = 300;
/** Results per group in the "All" view; a class chip shows the whole group. */
const ALL_PER_GROUP = 4;

/**
 * "Search anything on Solana — try Tesla", cycling through examples that exist and are buyable
 * in Tailswipe's index (/api/search/examples). Static text when motion is reduced.
 */
function RotatingPlaceholder() {
  const reduced = usePrefersReducedMotion();
  const { data } = useQuery({
    queryKey: ["search-examples"],
    queryFn: () => fetchJson<{ examples: string[] }>("/api/search/examples"),
    staleTime: 10 * 60_000,
    enabled: !reduced,
  });
  const examples = data?.examples ?? [];
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(true);
  useEffect(() => {
    if (reduced || examples.length < 2) return;
    let fade: ReturnType<typeof setTimeout> | undefined;
    const t = setInterval(() => {
      setShown(false);
      fade = setTimeout(() => {
        setI((n) => (n + 1) % examples.length);
        setShown(true);
      }, FADE_MS);
    }, ROTATE_MS);
    return () => {
      clearInterval(t);
      clearTimeout(fade);
    };
  }, [reduced, examples.length]);

  if (reduced || examples.length === 0)
    return (
      <>
        <span className="max-[359px]:hidden">{STATIC_PLACEHOLDER}</span>
        <span className="min-[360px]:hidden">{STATIC_PLACEHOLDER_SHORT}</span>
      </>
    );
  const cur = examples[i % examples.length];
  const next = examples[(i + 1) % examples.length];
  const fade = cn("transition-opacity duration-300", shown ? "opacity-100" : "opacity-0");
  // "Paste an address" isn't something to search for, so it gets its own line instead of
  // "…try paste an address"; the whole line fades when switching to or from it.
  if (cur === ADDRESS_EXAMPLE)
    return (
      <span data-testid="placeholder-example" className={cn("text-foreground/80", fade)}>
        {ADDRESS_LINE}
      </span>
    );
  return (
    <span className={next === ADDRESS_EXAMPLE ? fade : undefined}>
      {/* Phones under 360px have room for "Try Tesla", not the full lead. */}
      <span className="max-[359px]:hidden">Search anything on Solana — try&nbsp;</span>
      <span className="min-[360px]:hidden">Try&nbsp;</span>
      <span data-testid="placeholder-example" className={cn("text-foreground/80", fade)}>
        {cur}
      </span>
    </span>
  );
}

/** Placeholder sizes, largest first: the line shrinks until it fits the field on one line. */
const FIT_SIZES = [15, 14, 13, 12, 11];

/**
 * One-line placeholder that is never cut: it measures itself (and re-measures when the text
 * rotates or the field resizes) and steps the font down until the whole line fits.
 */
function FitLine({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      for (const px of FIT_SIZES) {
        el.style.fontSize = `${px}px`;
        if (el.scrollWidth <= el.clientWidth) return;
      }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    const mo = new MutationObserver(fit);
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, []);
  return (
    <span
      ref={ref}
      aria-hidden
      data-testid="search-placeholder"
      className="text-muted-foreground pointer-events-none absolute inset-0 flex items-center overflow-hidden text-[15px] whitespace-nowrap"
    >
      {children}
    </span>
  );
}

function ResultRow({ r, onGo }: { r: SearchItem; onGo: (href: string) => void }) {
  const money = useMoney();
  const up = (r.change24hPct ?? 0) >= 0;
  return (
    <Link
      href={r.href}
      onClick={(e) => {
        e.preventDefault();
        onGo(r.href);
      }}
      className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/[0.05] focus-visible:bg-white/[0.05] focus-visible:outline-none"
    >
      <TokenAvatar src={r.imageUrl} symbol={r.symbol} size={36} className="shrink-0 rounded-xl" />
      <span className="min-w-0 flex-1">
        <AssetTitle
          name={r.name}
          fullName={r.fullName}
          size="row"
          className="block leading-snug font-semibold"
        />
        <span className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-xs">
          <span>
            <span className="text-foreground/80 font-semibold">{r.symbol}</span>
            {r.issuerName && <> · {r.issuerName}</>}
          </span>
          <span className="font-mono tabular-nums">{money(r.priceUsd, { subscript: true })}</span>
          {r.change24hPct !== null && (
            <span className={cn("font-mono tabular-nums", up ? "text-safe" : "text-danger")}>
              {up ? "+" : ""}
              {r.change24hPct.toFixed(1)}%
            </span>
          )}
        </span>
      </span>
      {r.score ? (
        <SafetyBadge
          size="sm"
          kind={r.score.kind}
          level={r.score.level}
          score={r.score.score}
          className="shrink-0"
        />
      ) : (
        <span className="text-muted-foreground shrink-0 text-[11px]">Score on open</span>
      )}
    </Link>
  );
}

function Message({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-muted-foreground px-3 py-4 text-sm" role="status">
      {children}
    </p>
  );
}

/** Search field + live results grouped by class. Paste a mint to jump straight to it. */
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
  const [chip, setChip] = useState<{ query: string; cls: SearchClass | "all" }>({ query: "", cls: "all" });
  const query = useDebounced(q.trim(), 280);
  // A new query always starts on "All".
  const active = chip.query === query ? chip.cls : "all";
  // Address mistakes are caught instantly, without a request.
  const kind = classifyQuery(query);
  const badAddress = kind === "evm" || kind === "invalid";
  const { data, isFetching, isError } = useQuery({
    queryKey: ["search", query],
    queryFn: () => fetchJson<SearchResponse>(`/api/search?q=${encodeURIComponent(query)}`),
    enabled: query.length >= 2 && !badAddress,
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
  const ready = data && data.query === query ? data : null;
  const groups = ready ? ready.groups.filter((g) => active === "all" || g.assetClass === active) : [];
  const submit = () => {
    if (badAddress || !ready) return;
    const first = groups[0]?.items[0];
    if (ready.directHref) go(ready.directHref);
    else if (first) go(first.href);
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
  const chips = ready
    ? [
        { assetClass: "all" as const, label: "All", n: 0 },
        ...ready.groups.map((g) => ({ assetClass: g.assetClass, label: g.label, n: g.items.length })),
      ]
    : [];
  return (
    <div className="relative w-full">
      <div className="bg-surface focus-within:ring-honey/60 flex h-11 items-center gap-2 rounded-2xl px-3 ring-1 ring-white/[0.08]">
        {isFetching ? (
          <Loader2 className="text-muted-foreground size-4 shrink-0 animate-spin" aria-hidden />
        ) : (
          <Search className="text-muted-foreground size-4 shrink-0" aria-hidden />
        )}
        <div className="relative min-w-0 flex-1">
          {!q && (
            <FitLine>
              <RotatingPlaceholder />
            </FitLine>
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
            aria-label="Search memes, stocks, ETFs, commodities and pre-IPO tokens on Solana, or paste an address"
            aria-controls={listId}
            aria-expanded={showList}
            role="combobox"
            autoComplete="off"
            spellCheck={false}
            className="w-full bg-transparent text-[15px] outline-none"
          />
        </div>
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
            aria-label="Paste an address"
            className="text-muted-foreground hover:text-foreground flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium ring-1 ring-white/10"
          >
            <span className="hidden min-[400px]:inline">Paste</span>
            <ClipboardPaste className="size-3.5" aria-hidden />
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
          aria-label="Search results"
          onMouseDown={(e) => {
            // Keep focus in the field while clicking chips and results.
            if ((e.target as HTMLElement).closest("button,a")) e.preventDefault();
          }}
          className={cn(
            "bg-popover z-50 mt-2 max-h-[70dvh] overflow-y-auto rounded-2xl p-1.5 ring-1 ring-white/10",
            compact && "absolute inset-x-0 shadow-2xl shadow-black/60",
          )}
        >
          {kind === "evm" ? (
            <Message>{EVM_TEXT}</Message>
          ) : kind === "invalid" ? (
            <Message>{INVALID_TEXT}</Message>
          ) : isError ? (
            <Message>Search is busy. Try again in a moment.</Message>
          ) : ready ? (
            <>
              {ready.addressError === "evm" && <Message>{EVM_TEXT}</Message>}
              {ready.addressError === "invalid" && <Message>{INVALID_TEXT}</Message>}
              {ready.directHref && ready.groups.length === 0 && (
                <button
                  type="button"
                  onClick={() => go(ready.directHref!)}
                  className="w-full rounded-xl px-3 py-2.5 text-left text-sm hover:bg-white/5"
                >
                  Open token <span className="font-mono">{query.slice(0, 6)}…</span>
                </button>
              )}
              {!ready.addressError && ready.groups.length === 0 && !ready.directHref && (
                <Message>{EMPTY_TEXT}</Message>
              )}
              {chips.length > 1 && (
                <div
                  className="flex flex-wrap gap-1.5 px-1.5 pt-1 pb-2"
                  role="group"
                  aria-label="Filter by class"
                >
                  {chips.map((c) => (
                    <button
                      key={c.assetClass}
                      type="button"
                      aria-pressed={active === c.assetClass}
                      onClick={() => setChip({ query, cls: c.assetClass })}
                      className={cn(
                        "rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset",
                        active === c.assetClass
                          ? "bg-honey text-background ring-honey"
                          : "text-muted-foreground hover:text-foreground ring-white/10",
                      )}
                    >
                      {c.label}
                      {c.n > 0 && <span className="ml-1 font-mono opacity-70">{c.n}</span>}
                    </button>
                  ))}
                </div>
              )}
              {groups.map((g) => (
                <section key={g.assetClass} aria-label={g.label} className="pb-1">
                  <h3 className="text-muted-foreground px-2 pt-1 pb-0.5 text-[11px] font-semibold tracking-wide uppercase">
                    {g.label}
                  </h3>
                  {(active === "all" ? g.items.slice(0, ALL_PER_GROUP) : g.items).map((r) => (
                    <div key={r.mint} role="option" aria-selected={false}>
                      <ResultRow r={r} onGo={go} />
                    </div>
                  ))}
                  {active === "all" && g.items.length > ALL_PER_GROUP && (
                    <button
                      type="button"
                      onClick={() => setChip({ query, cls: g.assetClass })}
                      className="text-honey px-2 py-1 text-xs font-semibold hover:underline"
                    >
                      See all {g.items.length} {g.label}
                    </button>
                  )}
                </section>
              ))}
              {ready.indexLoading && (
                <p className="text-muted-foreground px-2 pb-1 text-xs">
                  Tokenized assets are still loading: more may appear.
                </p>
              )}
              <div className="m-2 flex flex-wrap items-center justify-between gap-2">
                <ApiTag section="search" />
                <CoinGeckoAttribution />
              </div>
            </>
          ) : (
            <Message>Searching…</Message>
          )}
        </div>
      )}
    </div>
  );
}

/** Desktop (1024px+): inline field. Phones and tablets: an icon that opens a search sheet. */
export function SearchBox({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className={cn("hidden w-full max-w-md lg:block xl:max-w-lg", className)}>
        <SearchPanel compact />
      </div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search tokens"
        className="bg-surface text-muted-foreground hover:text-foreground grid size-10 place-items-center rounded-full ring-1 ring-white/[0.08] lg:hidden"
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
