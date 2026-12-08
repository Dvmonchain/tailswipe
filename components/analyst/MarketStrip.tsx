"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { ApiTag } from "@/components/api/ApiTag";
import { sparklinePath } from "@/components/chart/Sparkline";
import { fetchJson } from "@/lib/client/api";
import { useMoney } from "@/lib/client/rates";
import type { MarketOverview } from "@/lib/market/overview";
import { cn } from "@/lib/utils";

function Tile({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "min-w-[150px] shrink-0 rounded-2xl bg-white/[0.04] px-3 py-2 ring-1 ring-white/[0.06] ring-inset sm:min-w-0",
        className,
      )}
    >
      <dt className="text-muted-foreground text-[10px] font-medium tracking-wider uppercase">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

function Pct({ v }: { v: number | null }) {
  if (v === null) return null;
  return (
    <span
      className={cn("font-mono text-xs font-semibold tabular-nums", v >= 0 ? "text-safe" : "text-danger")}
    >
      {v >= 0 ? "+" : ""}
      {v.toFixed(1)}%
    </span>
  );
}

function Trend({ points }: { points: number[] }) {
  const path = useMemo(() => sparklinePath(points, 80, 22), [points]);
  const up = points.length > 1 && points[points.length - 1]! >= points[0]!;
  if (!path) return null;
  return (
    <svg
      viewBox="0 0 80 22"
      className="h-[22px] w-20"
      aria-label={`7 day market cap trend: ${up ? "up" : "down"}`}
    >
      <path
        d={path}
        fill="none"
        stroke={up ? "var(--color-safe)" : "var(--color-danger)"}
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

const FG_TONE = (v: number) =>
  v <= 24 ? "text-danger" : v <= 44 ? "text-warn" : v <= 55 ? "text-foreground" : "text-safe";

/** Analyst header strip: global and DeFi market cap, fear & greed, tokenized-stock totals. */
export function MarketStrip() {
  const money = useMoney();
  const q = useQuery({
    queryKey: ["market-overview"],
    queryFn: () => fetchJson<MarketOverview>("/api/market/overview"),
    refetchInterval: 120_000,
    staleTime: 60_000,
  });
  const d = q.data;
  const big = (v: number | null | undefined) => (v == null ? "—" : money(v, { compact: true }));

  return (
    <section aria-label="Market context" className="space-y-1.5">
      {q.isPending ? (
        <div className="bg-muted/50 h-[60px] animate-pulse rounded-2xl" aria-hidden />
      ) : (
        // Scrolls sideways on phones, so it must be reachable by keyboard.
        <dl
          tabIndex={0}
          aria-label="Market figures"
          className="focus-visible:ring-ring flex [scrollbar-width:none] gap-2 overflow-x-auto rounded-2xl pb-1 outline-none focus-visible:ring-2 sm:grid sm:grid-cols-3 sm:overflow-visible lg:grid-cols-6"
        >
          <Tile label="Crypto market cap">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-sm font-bold tabular-nums">{big(d?.totalMarketCapUsd)}</span>
              {d?.marketCapTrend ? (
                <Trend points={d.marketCapTrend} />
              ) : (
                <Pct v={d?.marketCapChange24hPct ?? null} />
              )}
            </div>
            {d?.marketCapTrend && (
              <span className="text-muted-foreground text-[11px]">
                24h <Pct v={d.marketCapChange24hPct} />
              </span>
            )}
          </Tile>
          <Tile label="24h volume">
            <span className="font-mono text-sm font-bold tabular-nums">{big(d?.totalVolume24hUsd)}</span>
            {d?.btcDominancePct != null && (
              <span className="text-muted-foreground block text-[11px]">
                BTC dominance {d.btcDominancePct.toFixed(1)}%
              </span>
            )}
          </Tile>
          <Tile label="DeFi market cap">
            <span className="font-mono text-sm font-bold tabular-nums">{big(d?.defiMarketCapUsd)}</span>
            {d?.defiDominancePct != null && (
              <span className="text-muted-foreground block text-[11px]">
                {d.defiDominancePct.toFixed(1)}% of crypto
              </span>
            )}
          </Tile>
          <Tile label="Fear & greed">
            {d?.fearGreed ? (
              <>
                <span className={cn("font-mono text-sm font-bold tabular-nums", FG_TONE(d.fearGreed.value))}>
                  {d.fearGreed.value}
                </span>{" "}
                <span className="text-xs">{d.fearGreed.label}</span>
                <span
                  aria-hidden
                  className="from-danger via-warn to-safe mt-1 block h-1 rounded-full bg-gradient-to-r"
                >
                  <span
                    className="bg-foreground relative -top-0.5 block size-2 rounded-full ring-2 ring-black/60"
                    style={{ marginLeft: `calc(${d.fearGreed.value}% - 4px)` }}
                  />
                </span>
              </>
            ) : (
              <span className="text-muted-foreground text-sm">—</span>
            )}
          </Tile>
          <Tile label="Tokenized stocks">
            {d?.tokenizedStocks ? (
              <>
                <span className="font-mono text-sm font-bold tabular-nums">
                  {big(d.tokenizedStocks.marketCapUsd)}
                </span>
                <span className="text-muted-foreground block text-[11px]">
                  {big(d.tokenizedStocks.volume24hUsd)} 24h vol · {d.tokenizedStocks.assets} stocks
                </span>
              </>
            ) : (
              <span className="text-muted-foreground text-xs">Loading tokenized stocks…</span>
            )}
          </Tile>
          <Tile label="All tokenized assets">
            {d?.tokenizedAll ? (
              <>
                <span className="font-mono text-sm font-bold tabular-nums">
                  {big(d.tokenizedAll.marketCapUsd)}
                </span>
                <span className="text-muted-foreground block text-[11px]">
                  {big(d.tokenizedAll.volume24hUsd)} 24h vol · {d.tokenizedAll.assets} assets
                </span>
              </>
            ) : (
              <span className="text-muted-foreground text-xs">—</span>
            )}
          </Tile>
        </dl>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ApiTag section="analyst.market" />
        {d?.marketCapTrendPlanRequired && (
          <span className="text-muted-foreground text-[11px]">
            Market-cap trend line: available with CoinGecko Pro/Analyst plan
          </span>
        )}
      </div>
    </section>
  );
}
