"use client";

import { useId, useMemo, useState } from "react";
import { CHART_TF_LIST, type ChartTf } from "@/lib/chart";
import { useMoney } from "@/lib/client/rates";
import { cn } from "@/lib/utils";
import { sparklinePath, useChart } from "./Sparkline";

const W = 600;
const H = 200;
const PAD = 4;

/** Price chart with timeframe switcher and a hover/tap readout. */
export function PriceChart({ mint, pool }: { mint: string; pool: string }) {
  const [tf, setTf] = useState<ChartTf>("24h");
  const { data, isPending, isError } = useChart(mint, pool, tf);
  const money = useMoney();
  const gradId = useId();
  const [hover, setHover] = useState<number | null>(null);

  const closes = useMemo(() => data?.candles.map((c) => c[4]) ?? [], [data]);
  const path = useMemo(() => sparklinePath(closes, W, H, PAD), [closes]);
  const up = closes.length > 1 ? closes[closes.length - 1]! >= closes[0]! : true;
  const stroke = up ? "var(--color-safe)" : "var(--color-danger)";
  const change = closes.length > 1 ? ((closes[closes.length - 1]! - closes[0]!) / closes[0]!) * 100 : null;

  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const xAt = (i: number) => PAD + (i * (W - PAD * 2)) / Math.max(1, closes.length - 1);
  const yAt = (c: number) => PAD + (1 - (c - min) / (max - min || 1)) * (H - PAD * 2);

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const frac = (e.clientX - r.left) / r.width;
    setHover(Math.max(0, Math.min(closes.length - 1, Math.round(frac * (closes.length - 1)))));
  };
  const h = hover !== null ? data?.candles[hover] : null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-sm tabular-nums" aria-live="polite">
          {h ? (
            <>
              {money(h[4])}{" "}
              <span className="text-muted-foreground">
                {new Date(h[0] * 1000).toLocaleString(undefined, {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
            </>
          ) : change !== null ? (
            <span className={up ? "text-safe" : "text-danger"}>
              {change >= 0 ? "+" : ""}
              {change.toFixed(1)}% <span className="text-muted-foreground">over {tf}</span>
            </span>
          ) : (
            " "
          )}
        </p>
        <div role="tablist" aria-label="Chart timeframe" className="bg-muted flex gap-1 rounded-full p-0.5">
          {CHART_TF_LIST.map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tf === t}
              onClick={() => setTf(t)}
              className={cn(
                "rounded-full px-2.5 py-1 text-xs font-medium",
                tf === t
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      {isPending ? (
        <div className="bg-muted/60 h-[200px] animate-pulse rounded-xl" aria-hidden />
      ) : isError || !path ? (
        <div className="bg-muted/40 text-muted-foreground grid h-[200px] place-items-center rounded-xl text-sm">
          Chart unavailable for this timeframe
        </div>
      ) : (
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="h-[200px] w-full touch-none"
          role="img"
          aria-label={`${tf} price chart, ${up ? "up" : "down"} ${change === null ? "" : Math.abs(change).toFixed(1) + "%"}`}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={stroke} stopOpacity="0.25" />
              <stop offset="100%" stopColor={stroke} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${path} L${W - PAD},${H} L${PAD},${H} Z`} fill={`url(#${gradId})`} />
          <path
            d={path}
            fill="none"
            stroke={stroke}
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
          />
          {hover !== null && closes[hover] !== undefined && (
            <>
              <line
                x1={xAt(hover)}
                x2={xAt(hover)}
                y1={0}
                y2={H}
                stroke="currentColor"
                strokeOpacity="0.25"
                vectorEffect="non-scaling-stroke"
              />
              <circle cx={xAt(hover)} cy={yAt(closes[hover]!)} r="4" fill={stroke} />
            </>
          )}
        </svg>
      )}
    </div>
  );
}
