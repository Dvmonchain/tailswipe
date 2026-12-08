"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ApiTag } from "@/components/api/ApiTag";
import { fetchJson } from "@/lib/client/api";
import { useMoney } from "@/lib/client/rates";
import type { AssetChart as AssetChartData, AssetChartTf } from "@/lib/rwa/asset";
import { cn } from "@/lib/utils";

const TFS: AssetChartTf[] = ["1d", "7d", "30d", "1y"];
const W = 640;
const H = 220;
const PAD = 6;

function scale(series: [number, number][][]) {
  const all = series.flat();
  const t0 = Math.min(...all.map((p) => p[0]));
  const t1 = Math.max(...all.map((p) => p[0]));
  const lo = Math.min(...all.map((p) => p[1]));
  const hi = Math.max(...all.map((p) => p[1]));
  const x = (t: number) => PAD + ((t - t0) / (t1 - t0 || 1)) * (W - PAD * 2);
  const y = (v: number) => PAD + (1 - (v - lo) / (hi - lo || 1)) * (H - PAD * 2);
  return { x, y, lo, hi };
}

const pathOf = (s: [number, number][], x: (t: number) => number, y: (v: number) => number) =>
  s.map((p, i) => `${i ? "L" : "M"}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join(" ");

/**
 * Price chart for a tokenized asset: this token's price (CoinGecko /coins/{id}/market_chart) and,
 * on paid plans, the average across all tokenized versions (/rwas/{id}/market_chart) as a dashed line.
 */
export function AssetChart({ id, rwaId, symbol }: { id: string; rwaId: string; symbol: string }) {
  const [tf, setTf] = useState<AssetChartTf>("7d");
  const money = useMoney();
  const q = useQuery({
    queryKey: ["asset-chart", id, tf],
    queryFn: () => fetchJson<AssetChartData>(`/api/asset/${id}/chart?tf=${tf}&rwa=${rwaId}`),
    staleTime: 60_000,
    retry: 1,
  });

  const drawn = useMemo(() => {
    const d = q.data;
    if (!d || d.prices.length < 2) return null;
    const series = d.average && d.average.length > 1 ? [d.prices, d.average] : [d.prices];
    const { x, y, lo, hi } = scale(series);
    const first = d.prices[0]![1];
    const last = d.prices[d.prices.length - 1]![1];
    const pct = (last / first - 1) * 100;
    return {
      price: pathOf(d.prices, x, y),
      average: series[1] ? pathOf(series[1], x, y) : null,
      lo,
      hi,
      pct,
    };
  }, [q.data]);

  const up = (drawn?.pct ?? 0) >= 0;
  const stroke = up ? "var(--color-safe)" : "var(--color-danger)";

  return (
    <section aria-labelledby="chart-h" className="rounded-2xl bg-white/[0.03] p-3 ring-1 ring-white/[0.06]">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 id="chart-h" className="text-sm font-semibold">
          Price
          {drawn && (
            <span className={cn("ml-2 font-mono text-xs tabular-nums", up ? "text-safe" : "text-danger")}>
              {up ? "+" : ""}
              {drawn.pct.toFixed(1)}% · {tf}
            </span>
          )}
        </h2>
        <div role="radiogroup" aria-label="Chart range" className="flex gap-1">
          {TFS.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={tf === t}
              onClick={() => setTf(t)}
              className={cn(
                "rounded-lg px-2 py-1 font-mono text-xs",
                tf === t ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {q.isPending ? (
        <div className="bg-muted/50 h-[220px] animate-pulse rounded-lg" aria-hidden />
      ) : !drawn ? (
        <div className="text-muted-foreground grid h-[220px] place-items-center text-sm">
          Chart unavailable
        </div>
      ) : (
        <div className="relative">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="h-[220px] w-full"
            role="img"
            aria-label={`${symbol} price over ${tf}: ${up ? "up" : "down"} ${Math.abs(drawn.pct).toFixed(1)}%`}
          >
            {drawn.average && (
              <path
                d={drawn.average}
                fill="none"
                stroke="var(--color-muted-foreground)"
                strokeWidth="1.5"
                strokeDasharray="4 4"
                vectorEffect="non-scaling-stroke"
              />
            )}
            <path
              d={drawn.price}
              fill="none"
              stroke={stroke}
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <span className="text-muted-foreground absolute top-0 left-1 font-mono text-[10px]">
            {money(drawn.hi)}
          </span>
          <span className="text-muted-foreground absolute bottom-0 left-1 font-mono text-[10px]">
            {money(drawn.lo)}
          </span>
        </div>
      )}

      <div className="text-muted-foreground mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-0.5 w-4 rounded" style={{ background: stroke }} />
          {symbol}
        </span>
        {q.data?.average ? (
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="inline-block w-4 border-t border-dashed border-current" />
            Average across tokenized versions
          </span>
        ) : q.data?.averagePlanRequired ? (
          <span>Market-average line: available with CoinGecko Pro/Analyst plan</span>
        ) : null}
      </div>
      <ApiTag section="rwa.chart" className="mt-2" />
    </section>
  );
}
