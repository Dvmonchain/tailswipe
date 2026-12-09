"use client";

import { useQuery } from "@tanstack/react-query";
import { useId, useMemo } from "react";
import { fetchJson } from "@/lib/client/api";
import type { ChartResponse, ChartTf } from "@/lib/chart";
import { cn } from "@/lib/utils";

export function useChart(mint: string, pool: string, tf: ChartTf, enabled = true) {
  return useQuery({
    queryKey: ["chart", pool, tf],
    queryFn: () => fetchJson<ChartResponse>(`/api/token/${mint}/chart?tf=${tf}&pool=${pool}`),
    enabled,
    staleTime: 60_000,
    retry: 1,
  });
}

/** % change across the drawn window (first vs last close). Exported for tests. */
export function sparklineChange(closes: number[]): number | null {
  if (closes.length < 2 || !(closes[0]! > 0)) return null;
  return (closes[closes.length - 1]! / closes[0]! - 1) * 100;
}

/** Builds an SVG path for closing prices scaled into width × height. Exported for tests. */
export function sparklinePath(closes: number[], width: number, height: number, pad = 2): string {
  if (closes.length < 2) return "";
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const span = max - min || 1;
  const stepX = (width - pad * 2) / (closes.length - 1);
  return closes
    .map((c, i) => {
      const x = pad + i * stepX;
      const y = pad + (1 - (c - min) / span) * (height - pad * 2);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

/**
 * 24h sparkline. Lazy: only fetches when `enabled` (the top card), so we never
 * request OHLCV for every card in the queue.
 */
export function Sparkline({
  mint,
  pool,
  enabled,
  className,
  height = 56,
}: {
  mint: string;
  pool: string;
  enabled: boolean;
  className?: string;
  height?: number;
}) {
  const { data, isPending, isError } = useChart(mint, pool, "24h", enabled);
  const closes = useMemo(() => data?.candles.map((c) => c[4]) ?? [], [data]);

  if (!enabled || isPending) {
    return (
      <div
        className={cn("bg-muted/60 shrink-0 animate-pulse rounded-lg", className)}
        style={{ height }}
        aria-hidden
      />
    );
  }
  return <SparkDraw closes={isError ? [] : closes} height={height} className={className} window="24h" />;
}

/** 7-day line from CoinGecko's sparkline (tokenized stocks/ETFs): no extra request. */
export function StaticSparkline({
  points,
  className,
  height = 56,
}: {
  points: number[] | null | undefined;
  className?: string;
  height?: number;
}) {
  // Thin the ~168 hourly points so the path stays light.
  const closes = useMemo(() => {
    const p = points ?? [];
    const step = Math.max(1, Math.floor(p.length / 84));
    return p.filter((_, i) => i % step === 0 || i === p.length - 1);
  }, [points]);
  return <SparkDraw closes={closes} height={height} className={className} window="7d" />;
}

function SparkDraw({
  closes,
  height,
  className,
  window,
}: {
  closes: number[];
  height: number;
  className?: string;
  window: "24h" | "7d";
}) {
  const gradId = useId();
  const width = 320;
  // The timeframe and change sit in their own row above the line (never on top of it); the whole
  // block keeps the height it was given, so the card layout doesn't move.
  const ROW = 18;
  const plotH = Math.max(24, height - ROW);

  // Colour and label come from the same window the line draws (first vs last close).
  // 6px of padding top and bottom: the line never touches the edges.
  const { path, pct } = useMemo(
    () => ({ path: sparklinePath(closes, width, plotH, 6), pct: sparklineChange(closes) }),
    [closes, plotH],
  );
  const trend = pct === null || Math.abs(pct) < 0.05 ? "flat" : pct > 0 ? "up" : "down";

  if (!path) {
    return (
      <div
        className={cn(
          "bg-muted/40 text-muted-foreground grid shrink-0 place-items-center rounded-lg text-xs",
          className,
        )}
        style={{ height }}
      >
        Chart unavailable
      </div>
    );
  }
  const stroke =
    trend === "up"
      ? "var(--color-safe)"
      : trend === "down"
        ? "var(--color-danger)"
        : "var(--color-muted-foreground)";
  const label =
    pct === null
      ? ""
      : `${pct >= 0 ? "+" : ""}${Math.abs(pct) >= 1000 ? Math.round(pct).toLocaleString("en-US") : pct.toFixed(1)}%`;
  return (
    <div className={cn("flex w-full shrink-0 flex-col", className)} style={{ height }}>
      <div
        aria-hidden
        className="flex items-center justify-between font-mono text-[10px] leading-none font-semibold tabular-nums"
        style={{ height: ROW }}
      >
        <span className="text-muted-foreground tracking-wider uppercase">{window}</span>
        <span
          className={
            trend === "up" ? "text-safe" : trend === "down" ? "text-danger" : "text-muted-foreground"
          }
        >
          {label}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${plotH}`}
        preserveAspectRatio="none"
        className="w-full"
        style={{ height: plotH }}
        role="img"
        aria-label={`${window === "7d" ? "7 day" : "24 hour"} price chart, ${trend === "flat" ? "flat" : `${trend} ${label}`}`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${path} L${width - 6},${plotH} L6,${plotH} Z`} fill={`url(#${gradId})`} />
        <path
          d={path}
          fill="none"
          stroke={stroke}
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
