"use client";

import { AssetTitle } from "@/components/ui/AssetTitle";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Download,
  GitCompareArrows,
  Search,
  ShieldOff,
  Star,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AssetClassSwitcher } from "@/components/assets/AssetClassSwitcher";
import { ApiTag } from "@/components/api/ApiTag";
import { ModeToggle } from "@/components/shell/ModeToggle";
import { TokenAvatar } from "@/components/token/TokenAvatar";
import { assetHref, tradableLabel } from "@/lib/assets/links";
import { LIQ_STEPS, SORT_KEYS, VOL_STEPS, type SortKey } from "@/lib/assets/query";
import type { ScreenerResult } from "@/lib/assets/screener";
import { ASSET_TABS, type AssetRow, type AssetTab } from "@/lib/assets/types";
import { fetchJson } from "@/lib/client/api";
import { clearCompare, toggleCompare, useComparePicks } from "@/lib/client/compare";
import { MAX_COMPARE } from "@/lib/compare/series";
import { useCurrency, useMoney } from "@/lib/client/rates";
import { toggleWatchRow, useWatchlist } from "@/lib/client/watchlist";
import { formatMoney } from "@/lib/currency";
import { formatCountCompact } from "@/lib/format";
import { CLASS_LABEL } from "@/lib/rwa/display";
import { cn } from "@/lib/utils";
import { BUY_REASON } from "@/lib/rwa/buyStatus";
import { buyStatusCell } from "@/lib/rwa/buyUi";

const PAGE = 50;
type Level = "green" | "yellow" | "red";
type Resp = ScreenerResult & { nextCursor: number | null; generatedAt: string };

const LIQ_OPTIONS = [0, ...LIQ_STEPS];
const VOL_OPTIONS = [0, ...VOL_STEPS];
/** Option label with its live result count, e.g. "Liq ≥ $1M (21)". */
const withCount = (text: string, n: number | undefined) =>
  n === undefined ? text : `${text} (${n.toLocaleString("en-US")})`;
const LEVEL_DOT: Record<Level, string> = { green: "bg-safe", yellow: "bg-warn", red: "bg-danger" };
const LEVEL_TEXT: Record<Level, string> = { green: "text-safe", yellow: "text-warn", red: "text-danger" };
const TONE: Record<string, string> = {
  good: "text-safe",
  warn: "text-warn",
  muted: "text-muted-foreground",
  bad: "text-danger",
};

interface State {
  tab: AssetTab;
  level: Level | "";
  issuer: string;
  /** Include high-risk (red) tokens. Analyst-only, separate from Swipe's "High-risk only" switch. */
  risky: boolean;
  minLiq: number;
  minVol: number;
  q: string;
  sort: SortKey;
  dir: "asc" | "desc";
  page: number;
}

function readState(sp: URLSearchParams): State {
  const tab = sp.get("class");
  const sort = sp.get("sort");
  const level = sp.get("level");
  return {
    tab: (ASSET_TABS as readonly string[]).includes(tab ?? "") ? (tab as AssetTab) : "all",
    level: level === "green" || level === "yellow" || level === "red" ? level : "",
    issuer: sp.get("issuer") ?? "",
    risky: sp.get("risky") === "1",
    minLiq: Number(sp.get("minLiq")) || 0,
    minVol: Number(sp.get("minVol")) || 0,
    q: sp.get("q") ?? "",
    sort: (SORT_KEYS as readonly string[]).includes(sort ?? "") ? (sort as SortKey) : "volume",
    dir: sp.get("dir") === "asc" ? "asc" : "desc",
    page: Math.max(0, Number(sp.get("page")) || 0),
  };
}

function writeState(s: State): string {
  const p = new URLSearchParams();
  if (s.tab !== "all") p.set("class", s.tab);
  if (s.level) p.set("level", s.level);
  if (s.issuer) p.set("issuer", s.issuer);
  if (s.risky) p.set("risky", "1");
  if (s.minLiq) p.set("minLiq", String(s.minLiq));
  if (s.minVol) p.set("minVol", String(s.minVol));
  if (s.q) p.set("q", s.q);
  if (s.sort !== "volume") p.set("sort", s.sort);
  if (s.dir !== "desc") p.set("dir", s.dir);
  if (s.page) p.set("page", String(s.page));
  return p.toString();
}

/** Analyst screener: every Solana asset (and view-only RWAs), sortable, filterable, paginated. */
export function Screener() {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  // Filters live in state (read from the URL once) and are mirrored to the URL, so quick
  // successive changes never read a stale URL.
  const [s, setS] = useState<State>(() => readState(new URLSearchParams(sp.toString())));
  // Red rows are hidden unless asked for here (or the Safety filter is set to red).
  const showRisky = s.risky || s.level === "red";
  const money = useMoney();
  const [search, setSearch] = useState(s.q);

  const set = (patch: Partial<State>) => setS((prev) => ({ ...prev, page: 0, ...patch }));

  useEffect(() => {
    const qs = writeState(s);
    if (qs !== sp.toString()) router.replace(qs ? `${path}?${qs}` : path, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mirror state to the URL only when state changes
  }, [s]);

  // Debounced search box → URL.
  useEffect(() => {
    if (search === s.q) return;
    const t = setTimeout(() => set({ q: search.trim() }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the typed text drives this
  }, [search]);

  const apiQs = new URLSearchParams({
    class: s.tab,
    sort: s.sort,
    dir: s.dir,
    cursor: String(s.page * PAGE),
    limit: String(PAGE),
    showRisky: String(showRisky),
  });
  if (s.level) apiQs.set("level", s.level);
  if (s.issuer) apiQs.set("issuer", s.issuer);
  if (s.minLiq) apiQs.set("minLiquidity", String(s.minLiq));
  if (s.minVol) apiQs.set("minVolume", String(s.minVol));
  if (s.q) apiQs.set("q", s.q);

  const exportQs = new URLSearchParams(apiQs);
  exportQs.delete("cursor");
  exportQs.delete("limit");

  const query = useQuery({
    queryKey: ["assets", apiQs.toString()],
    queryFn: () => fetchJson<Resp>(`/api/assets?${apiQs}`),
    placeholderData: keepPreviousData,
    refetchInterval: (q) => (q.state.data?.loading ? 5_000 : 60_000),
  });
  const d = query.data;
  const f = d?.facets;
  const rows = d?.rows ?? [];
  const activeFilters = Boolean(s.level || s.issuer || s.risky || s.minLiq || s.minVol || s.q);
  const clearFilters = () => {
    setSearch("");
    set({ level: "", issuer: "", risky: false, minLiq: 0, minVol: 0, q: "" });
  };
  const from = d && d.total ? s.page * PAGE + 1 : 0;
  const to = d ? Math.min(d.total, (s.page + 1) * PAGE) : 0;

  const sortBy = (k: SortKey) =>
    setS((prev) => ({
      ...prev,
      page: 0,
      sort: k,
      dir: prev.sort === k ? (prev.dir === "desc" ? "asc" : "desc") : k === "name" ? "asc" : "desc",
    }));

  return (
    <div className="space-y-3">
      <AssetClassSwitcher
        value={s.tab}
        onChange={(t) => set(t === "meme" ? { tab: t, issuer: "" } : { tab: t })}
        leading={<ModeToggle compact className="md:hidden" />}
      />

      <div className="flex flex-wrap items-center gap-2" role="search" aria-label="Screener filters">
        <label className="relative min-w-[180px] flex-1 sm:max-w-xs">
          <span className="sr-only">Search assets</span>
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ticker, issuer, mint"
            className="bg-surface focus-visible:ring-ring h-9 w-full rounded-full pr-3 pl-9 text-sm ring-1 ring-white/10 outline-none focus-visible:ring-2"
          />
        </label>
        <Select
          label="Score level"
          value={s.level}
          onChange={(v) => set({ level: v as Level | "" })}
          options={(
            [
              ["", "Any level", "any"],
              ["green", "Green only", "green"],
              ["yellow", "Yellow only", "yellow"],
              ["red", "Red only", "red"],
            ] as const
          ).map(([v, t, k]) => opt(v, t, f?.level[k], s.level))}
        />
        {s.tab !== "meme" && (
          <Select
            label="Issuer"
            value={s.issuer}
            onChange={(v) => set({ issuer: v })}
            options={[
              opt("", "Any issuer", f?.issuer.any, s.issuer),
              ...(d?.issuers ?? []).map((i) => opt(i.id, i.name, i.count, s.issuer)),
            ]}
          />
        )}
        <Select
          label="Minimum Solana liquidity"
          value={String(s.minLiq)}
          onChange={(v) => set({ minLiq: Number(v) })}
          options={LIQ_OPTIONS.map((v) =>
            opt(
              String(v),
              v ? `Liq ≥ ${money(v, { compact: true, whole: true })}` : "Any liquidity",
              f?.minLiquidity[String(v)],
              String(s.minLiq),
            ),
          )}
        />
        <Select
          label="Minimum 24h volume"
          value={String(s.minVol)}
          onChange={(v) => set({ minVol: Number(v) })}
          options={VOL_OPTIONS.map((v) =>
            opt(
              String(v),
              v ? `Vol ≥ ${money(v, { compact: true, whole: true })}` : "Any volume",
              f?.minVolume[String(v)],
              String(s.minVol),
            ),
          )}
        />
        {activeFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="text-muted-foreground hover:text-foreground inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm ring-1 ring-white/10"
          >
            <X className="size-3.5" aria-hidden /> Clear filters
          </button>
        )}
        {/* Phones: sorting lives in a menu (no column headers on cards). */}
        <Select
          className="md:hidden"
          label="Sort by"
          value={`${s.sort}:${s.dir}`}
          onChange={(v) => {
            const [k, dir] = v.split(":") as [SortKey, "asc" | "desc"];
            set({ sort: k, dir });
          }}
          options={[
            ["volume:desc", "Volume ↓"],
            ["liquidity:desc", "Liquidity ↓"],
            ["change24h:desc", "24h gainers"],
            ["change24h:asc", "24h losers"],
            ["marketCap:desc", "Market cap ↓"],
            ["score:desc", "Score ↓"],
            ["name:asc", "Name A–Z"],
            ["newest:desc", "Newest on Solana"],
          ]}
        />
      </div>

      <div
        className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-xs"
        aria-live="polite"
      >
        <span>
          {query.isPending
            ? "Loading…"
            : d?.loading && !rows.length
              ? "Loading tokenized assets…"
              : `${from.toLocaleString("en-US")}–${to.toLocaleString("en-US")} of ${(d?.total ?? 0).toLocaleString("en-US")} assets`}
          {query.isFetching && !query.isPending && " · updating"}
          <span
            className="text-safe ml-2 font-medium"
            title="Every row is on Solana and passed a $1 test buy: Jupiter routed it and the exact transaction passed a Solana simulation. “✓ Market hours”: Jupiter fills it only during US market hours, and the test re-runs when the market opens. “Checking…”: the test hasn’t run yet; the row leaves the list if it fails."
          >
            ✓ Buyable on Solana only
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-3">
          {!showRisky && (d?.hiddenRisky ?? 0) > 0 && (
            <button
              type="button"
              onClick={() => set({ risky: true })}
              className="text-danger flex items-center gap-1 hover:underline"
            >
              <ShieldOff className="size-3.5" aria-hidden /> {d!.hiddenRisky} high-risk hidden · show
            </button>
          )}
          <a
            href={`/api/export.csv?${exportQs}`}
            download
            className="text-foreground hover:bg-muted inline-flex items-center gap-1 rounded-full px-2.5 py-1 ring-1 ring-white/10"
            title="Download every row matching these filters (not just this page)"
          >
            <Download className="size-3.5" aria-hidden /> Export CSV
          </a>
        </span>
      </div>

      {query.isError ? (
        <div className="rounded-2xl border border-dashed p-6 text-center text-sm">
          Couldn&apos;t load the screener.{" "}
          <button type="button" className="underline" onClick={() => void query.refetch()}>
            Try again
          </button>
        </div>
      ) : query.isPending ? (
        <div className="bg-muted/40 h-96 animate-pulse rounded-2xl" aria-hidden />
      ) : rows.length === 0 ? (
        <div className="text-muted-foreground rounded-2xl border border-dashed p-8 text-center text-sm">
          {d?.loading
            ? "Loading tokenized assets… the first visit can take up to a minute."
            : "No assets match these filters."}
        </div>
      ) : (
        <>
          <ScreenerTable rows={rows} sort={s.sort} dir={s.dir} onSort={sortBy} />
          <ScreenerCards rows={rows} />
        </>
      )}

      <CompareTray />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-2">
          <ApiTag section="analyst.screener" />
          <ApiTag section="analyst.export" />
        </span>
        <nav aria-label="Pages" className="flex items-center gap-1">
          <button
            type="button"
            disabled={s.page === 0}
            onClick={() => set({ page: s.page - 1 })}
            className="hover:bg-muted grid size-9 place-items-center rounded-full disabled:opacity-40"
            aria-label="Previous page"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <span className="font-mono text-xs tabular-nums">
            {s.page + 1} / {Math.max(1, Math.ceil((d?.total ?? 0) / PAGE))}
          </span>
          <button
            type="button"
            disabled={!d?.nextCursor}
            onClick={() => set({ page: s.page + 1 })}
            className="hover:bg-muted grid size-9 place-items-center rounded-full disabled:opacity-40"
            aria-label="Next page"
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </nav>
      </div>
    </div>
  );
}

/** [value, label, disabled]. */
type Opt = [string, string, boolean?];

/** A menu option with its live count; options that would show nothing are disabled (unless selected). */
function opt(value: string, text: string, count: number | undefined, current: string): Opt {
  return [value, withCount(text, count), count === 0 && value !== current && value !== ""];
}

function Select({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Opt[];
  className?: string;
}) {
  // The first option is "Any …": anything else is an active filter and gets highlighted.
  const active = value !== (options[0]?.[0] ?? "");
  return (
    <label className={cn("relative", className)}>
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className={cn(
          "bg-surface focus-visible:ring-ring h-9 max-w-[220px] rounded-full px-3 text-sm ring-1 outline-none focus-visible:ring-2",
          active ? "bg-honey/10 text-honey ring-honey/60 font-medium" : "ring-white/10",
        )}
      >
        {options.map(([v, t, disabled]) => (
          <option key={v} value={v} disabled={disabled}>
            {t}
          </option>
        ))}
      </select>
    </label>
  );
}

function StarButton({ row }: { row: AssetRow }) {
  const watch = useWatchlist();
  if (!row.solanaMint) return <span className="inline-block size-8" aria-hidden />;
  const saved = watch.some((w) => w.mint === row.solanaMint);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        const now = toggleWatchRow(row);
        toast(now ? `Saved ${row.symbol} to your watchlist` : `Removed ${row.symbol} from your watchlist`);
      }}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${row.symbol} from watchlist` : `Save ${row.symbol} to watchlist`}
      className="hover:bg-muted grid size-8 place-items-center rounded-full"
    >
      <Star className={cn("size-4", saved ? "fill-honey text-honey" : "text-muted-foreground")} aria-hidden />
    </button>
  );
}

function CompareButton({ row }: { row: AssetRow }) {
  const picks = useComparePicks();
  const on = picks.some((p) => p.id === row.id);
  const full = !on && picks.length >= MAX_COMPARE;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        const r = toggleCompare({ id: row.id, symbol: row.symbol });
        if (r === "full") toast(`Compare up to ${MAX_COMPARE} assets. Remove one first.`);
      }}
      aria-pressed={on}
      aria-label={on ? `Remove ${row.symbol} from compare` : `Add ${row.symbol} to compare`}
      title={full ? `Compare up to ${MAX_COMPARE}` : "Compare"}
      className={cn(
        "hover:bg-muted grid size-8 place-items-center rounded-full",
        on ? "bg-honey/15 text-honey" : "text-muted-foreground",
        full && "opacity-40",
      )}
    >
      <GitCompareArrows className="size-4" aria-hidden />
    </button>
  );
}

/** Sticky bar with the assets picked for comparison. */
function CompareTray() {
  const picks = useComparePicks();
  if (!picks.length) return null;
  const href = `/analyst/compare?ids=${picks.map((p) => encodeURIComponent(p.id)).join(",")}`;
  return (
    <div
      role="region"
      aria-label="Compare tray"
      className="bg-card/95 sticky bottom-3 z-20 flex flex-wrap items-center gap-2 rounded-2xl px-3 py-2 shadow-lg ring-1 ring-white/10 backdrop-blur"
    >
      <GitCompareArrows className="text-primary size-4" aria-hidden />
      <span className="text-sm font-semibold">Compare</span>
      <ul className="flex flex-wrap gap-1.5" aria-label="Picked assets">
        {picks.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => toggleCompare(p)}
              className="bg-muted hover:bg-muted/70 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium"
              aria-label={`Remove ${p.symbol} from compare`}
            >
              {p.symbol} <X className="size-3" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <span className="text-muted-foreground text-xs">
        {picks.length}/{MAX_COMPARE}
      </span>
      <span className="ml-auto flex items-center gap-2">
        <button
          type="button"
          onClick={clearCompare}
          className="text-muted-foreground text-xs hover:underline"
        >
          Clear
        </button>
        {picks.length >= 2 ? (
          <Link
            href={href}
            className="bg-primary text-primary-foreground rounded-full px-4 py-1.5 text-sm font-semibold"
          >
            Compare {picks.length}
          </Link>
        ) : (
          <span className="text-muted-foreground text-xs">Pick one more to compare</span>
        )}
      </span>
    </div>
  );
}

function PctCell({ v }: { v: number | null }) {
  if (v === null) return <span className="text-muted-foreground">—</span>;
  return (
    <span className={cn("font-mono tabular-nums", v >= 0 ? "text-safe" : "text-danger")}>
      {v >= 0 ? "+" : ""}
      {Math.abs(v) >= 1000 ? Math.round(v).toLocaleString("en-US") : v.toFixed(1)}%
    </span>
  );
}

function ScoreCell({ row }: { row: AssetRow }) {
  if (!row.score) return <span className="text-muted-foreground">—</span>;
  const lvl = row.score.level;
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 font-mono font-semibold tabular-nums", LEVEL_TEXT[lvl])}
      title={row.score.kind === "quality" ? "Asset Quality Score" : "Safety Score"}
    >
      <span aria-hidden className={cn("size-2 rounded-full", LEVEL_DOT[lvl])} />
      {row.score.score}
      <span className="text-muted-foreground font-sans text-[10px] font-medium">
        {row.score.kind === "quality" ? "Quality" : "Safety"}
      </span>
    </span>
  );
}

function PriceCell({ row }: { row: AssetRow }) {
  const money = useMoney();
  const currency = useCurrency();
  return (
    <span className="block text-right">
      <span className="font-mono tabular-nums">{money(row.priceUsd, { subscript: true })}</span>
      {currency !== "USD" && row.priceUsd !== null && (
        <span className="text-muted-foreground block font-mono text-[11px] tabular-nums">
          {formatMoney(row.priceUsd, "USD", { subscript: true })}
        </span>
      )}
    </span>
  );
}

const COLS: { key: SortKey | null; label: string; align?: "right" }[] = [
  { key: "name", label: "Asset" },
  { key: null, label: "Class" },
  { key: "price", label: "Price", align: "right" },
  { key: "change1h", label: "1h", align: "right" },
  { key: "change24h", label: "24h", align: "right" },
  { key: "change7d", label: "7d", align: "right" },
  { key: "marketCap", label: "Mkt cap / FDV", align: "right" },
  { key: "volume", label: "24h vol", align: "right" },
  { key: "liquidity", label: "Sol liq", align: "right" },
  { key: "holders", label: "Holders", align: "right" },
  { key: "score", label: "Score" },
  { key: null, label: "Tradable" },
  { key: null, label: "Buyable on Solana" },
];

function ScreenerTable({
  rows,
  sort,
  dir,
  onSort,
}: {
  rows: AssetRow[];
  sort: SortKey;
  dir: "asc" | "desc";
  onSort: (k: SortKey) => void;
}) {
  const money = useMoney();
  const router = useRouter();
  return (
    <div className="hidden overflow-x-auto rounded-2xl ring-1 ring-white/[0.06] md:block">
      <table className="w-full text-sm">
        <caption className="sr-only">Screener results</caption>
        <thead className="bg-white/[0.03] text-left text-[11px] tracking-wide uppercase">
          <tr>
            <th scope="col" className="w-[76px] px-2 py-2">
              <span className="sr-only">Watchlist and compare</span>
            </th>
            {COLS.map((c) => (
              <th
                key={c.label}
                scope="col"
                aria-sort={c.key && c.key === sort ? (dir === "asc" ? "ascending" : "descending") : undefined}
                className={cn("px-2 py-2 font-medium whitespace-nowrap", c.align === "right" && "text-right")}
              >
                {c.key ? (
                  <button
                    type="button"
                    onClick={() => onSort(c.key!)}
                    className={cn(
                      "hover:text-foreground inline-flex items-center gap-1 uppercase",
                      c.key === sort ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {c.label}
                    {c.key === sort &&
                      (dir === "asc" ? (
                        <ArrowUp className="size-3" aria-hidden />
                      ) : (
                        <ArrowDown className="size-3" aria-hidden />
                      ))}
                  </button>
                ) : (
                  <span className="text-muted-foreground">{c.label}</span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-border/60 divide-y">
          {rows.map((r) => {
            const t = tradableLabel(r);
            const href = assetHref(r);
            return (
              <tr
                key={r.id}
                onClick={() => router.push(href)}
                className={cn("cursor-pointer hover:bg-white/[0.03]", !r.solanaMint && "opacity-75")}
              >
                <td className="px-2 py-1.5">
                  <span className="flex items-center">
                    <StarButton row={r} />
                    <CompareButton row={r} />
                  </span>
                </td>
                <td className="max-w-[240px] px-2 py-1.5">
                  <Link
                    href={href}
                    onClick={(e) => e.stopPropagation()}
                    className="flex min-w-0 items-center gap-2"
                  >
                    <TokenAvatar src={r.imageUrl} symbol={r.symbol} size={28} />
                    <span className="min-w-0">
                      <AssetTitle
                        name={r.name}
                        fullName={r.rwa?.fullName}
                        size="row"
                        className="block leading-snug font-semibold hover:underline"
                      />
                      <span className="text-muted-foreground block text-[11px] [overflow-wrap:anywhere]">
                        {r.symbol}
                        {r.rwa?.issuerName ? ` · ${r.rwa.issuerName}` : ""}
                      </span>
                    </span>
                  </Link>
                </td>
                <td className="px-2 py-1.5 text-xs whitespace-nowrap">{CLASS_LABEL[r.assetClass]}</td>
                <td className="px-2 py-1.5 whitespace-nowrap">
                  <PriceCell row={r} />
                </td>
                <td className="px-2 py-1.5 text-right text-xs">
                  <PctCell v={r.change1hPct} />
                </td>
                <td className="px-2 py-1.5 text-right text-xs">
                  <PctCell v={r.change24hPct} />
                </td>
                <td className="px-2 py-1.5 text-right text-xs">
                  <PctCell v={r.change7dPct} />
                </td>
                <td className="px-2 py-1.5 text-right font-mono text-xs whitespace-nowrap tabular-nums">
                  {money(r.marketCapUsd ?? r.fdvUsd, { compact: true })}
                  {r.marketCapUsd === null && r.fdvUsd !== null && (
                    <span className="text-muted-foreground"> FDV</span>
                  )}
                </td>
                <td className="px-2 py-1.5 text-right font-mono text-xs tabular-nums">
                  {money(r.volume24hUsd, { compact: true })}
                </td>
                <td className="px-2 py-1.5 text-right font-mono text-xs tabular-nums">
                  {r.via === "rfq" && !r.solanaLiquidityUsd ? (
                    <span className="text-muted-foreground">RFQ</span>
                  ) : (
                    money(r.solanaLiquidityUsd, { compact: true })
                  )}
                </td>
                <td className="px-2 py-1.5 text-right font-mono text-xs tabular-nums">
                  {r.holders === null ? "—" : formatCountCompact(r.holders)}
                </td>
                <td className="px-2 py-1.5 text-xs whitespace-nowrap">
                  <ScoreCell row={r} />
                </td>
                <td className={cn("px-2 py-1.5 text-xs whitespace-nowrap", TONE[t.tone])}>{t.text}</td>
                <BuyCell row={r} />
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** "Buyable on Solana": ✓ (passed the $1 test buy) or "Checking…" (memes too). Hover says why. */
function BuyCell({ row }: { row: AssetRow }) {
  const c = buyStatusCell(row.buyStatus);
  return (
    <td
      className={cn("px-2 py-1.5 text-xs whitespace-nowrap", TONE[c.tone])}
      title={BUY_REASON[row.buyReason]}
    >
      {c.text === "✓" && row.buyReason === "market_closed" ? (
        // Jupiter confirmed a market-maker route that fills only in US market hours; the full
        // test buy re-runs every 15 minutes and passes once the market opens.
        <>
          <span aria-hidden>✓ Market hours</span>
          <span className="sr-only">Buyable during US market hours</span>
        </>
      ) : c.text === "✓" ? (
        <>
          <span aria-hidden>✓</span>
          <span className="sr-only">Buyable</span>
        </>
      ) : (
        c.text
      )}
    </td>
  );
}

/** Phones: one card per asset with the key figures. */
function ScreenerCards({ rows }: { rows: AssetRow[] }) {
  const money = useMoney();
  return (
    <ul className="space-y-2 md:hidden" aria-label="Screener results">
      {rows.map((r) => {
        const t = tradableLabel(r);
        return (
          <li
            key={r.id}
            className={cn(
              "rounded-2xl bg-white/[0.03] p-3 ring-1 ring-white/[0.06]",
              !r.solanaMint && "opacity-80",
            )}
          >
            <div className="flex items-center gap-2">
              <Link href={assetHref(r)} className="flex min-w-0 flex-1 items-center gap-2">
                <TokenAvatar src={r.imageUrl} symbol={r.symbol} size={32} />
                <span className="min-w-0">
                  <AssetTitle
                    name={r.name}
                    fullName={r.rwa?.fullName}
                    size="row"
                    className="block leading-snug font-semibold"
                  />
                  <span className="text-muted-foreground block text-[11px] [overflow-wrap:anywhere]">
                    {CLASS_LABEL[r.assetClass]} · {r.symbol}
                    {r.rwa?.issuerName ? ` · ${r.rwa.issuerName}` : ""}
                  </span>
                </span>
              </Link>
              <PriceCell row={r} />
              <StarButton row={r} />
              <CompareButton row={r} />
            </div>
            <dl className="mt-2 grid grid-cols-4 gap-1 text-[11px]">
              <div>
                <dt className="text-muted-foreground">24h</dt>
                <dd>
                  <PctCell v={r.change24hPct} />
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Vol</dt>
                <dd className="font-mono tabular-nums">{money(r.volume24hUsd, { compact: true })}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Sol liq</dt>
                <dd className="font-mono tabular-nums">
                  {r.via === "rfq" && !r.solanaLiquidityUsd
                    ? "RFQ"
                    : money(r.solanaLiquidityUsd, { compact: true })}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Score</dt>
                <dd>
                  <ScoreCell row={r} />
                </dd>
              </div>
            </dl>
            <p className={cn("mt-1.5 text-[11px]", TONE[t.tone])}>
              {t.text}
              <span className={TONE[buyStatusCell(r.buyStatus).tone]}>
                {" "}
                · Buyable on Solana:{" "}
                {r.buyStatus === "buyable" && r.buyReason === "market_closed"
                  ? "✓ US market hours"
                  : buyStatusCell(r.buyStatus).text}
              </span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}
