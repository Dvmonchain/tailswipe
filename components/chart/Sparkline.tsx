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

  const { path, up } = useMemo(() => {
    const closes = data?.candles.map((c) => c[4]) ?? [];
    return {
      path: sparklinePath(closes, width, height),
      up: closes.length > 1 ? closes[closes.length - 1]! >= closes[0]! : true,
    };
  }, [data, height]);

  if (!enabled || isPending) {
    return <div className={cn("shrink-0 animate-pulse rounded-lg bg-muted/60", className)} style={{ height }} aria-hidden />;
  }
  if (isError || !path) {
    return (
      <div
        className={cn("grid shrink-0 place-items-center rounded-lg bg-muted/40 text-xs text-muted-foreground", className)}
        style={{ height }}
      >
        Chart unavailable
      </div>
    );
  }
  const stroke = up ? "var(--color-safe)" : "var(--color-danger)";
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={cn("w-full shrink-0", className)}
      style={{ height }}
      role="img"
      aria-label={`24 hour price chart, trending ${up ? "up" : "down"}`}
    >
      <defs>
        <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${path} L${width - 2},${height} L2,${height} Z`} fill={`url(#${gradId})`} />
      <path d={path} fill="none" stroke={stroke} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}
