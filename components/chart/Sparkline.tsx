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
  const gradId = useId();
  const width = 320;

  // Colour and label come from the same window the line draws (first vs last close).
  const { path, pct } = useMemo(() => {
    const closes = data?.candles.map((c) => c[4]) ?? [];
    return { path: sparklinePath(closes, width, height), pct: sparklineChange(closes) };
  }, [data, height]);
  const trend = pct === null || Math.abs(pct) < 0.05 ? "flat" : pct > 0 ? "up" : "down";

  if (!enabled || isPending) {
    return (
      <div
        className={cn("bg-muted/60 shrink-0 animate-pulse rounded-lg", className)}
        style={{ height }}
        aria-hidden
      />
    );
  }
  if (isError || !path) {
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
    <div className={cn("relative w-full shrink-0", className)} style={{ height }}>
      <span
        aria-hidden
        className={cn(
          "absolute top-0 right-0 rounded-md bg-black/40 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums",
          trend === "up" ? "text-safe" : trend === "down" ? "text-danger" : "text-muted-foreground",
        )}
      >
        chart 24h {label}
      </span>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="w-full"
        style={{ height }}
        role="img"
        aria-label={`24 hour price chart, ${trend === "flat" ? "flat" : `${trend} ${label}`}`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${path} L${width - 2},${height} L2,${height} Z`} fill={`url(#${gradId})`} />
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
