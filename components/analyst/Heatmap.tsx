"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ApiTag } from "@/components/api/ApiTag";
import { fetchJson } from "@/lib/client/api";
import { useMoney } from "@/lib/client/rates";
import {
  HEAT_GROUP_LABEL,
  HEAT_GROUPS,
  heatStep,
  type HeatCell,
  type HeatGroup,
} from "@/lib/market/categories";
import type { Heatmap as HeatmapData } from "@/lib/market/heatmap";
import { squarify } from "@/lib/market/treemap";
import { cn } from "@/lib/utils";

/**
 * Diverging fills: red (falling) … neutral grey (flat) … green (rising), matching the red/green
 * used for price changes everywhere in the app. Every cell also prints its signed % so colour is
 * never the only cue.
 */
export const FILL: Record<number, string> = {
  [-3]: "color-mix(in oklch, var(--color-danger) 92%, transparent)",
  [-2]: "color-mix(in oklch, var(--color-danger) 58%, #2a2a2e)",
  [-1]: "color-mix(in oklch, var(--color-danger) 30%, #2a2a2e)",
  0: "#2f2f34",
  1: "color-mix(in oklch, var(--color-safe) 26%, #2a2a2e)",
  2: "color-mix(in oklch, var(--color-safe) 50%, #2a2a2e)",
  3: "color-mix(in oklch, var(--color-safe) 85%, transparent)",
};
const INK: Record<number, string> = { [-3]: "text-white", 3: "text-black" };
const LEGEND: { step: number; label: string }[] = [
  { step: -3, label: "≤ −5%" },
  { step: -2, label: "−2%" },
  { step: -1, label: "−0.5%" },
  { step: 0, label: "flat" },
  { step: 1, label: "+0.5%" },
  { step: 2, label: "+2%" },
  { step: 3, label: "≥ +5%" },
];

const pct = (v: number | null) =>
  v === null
    ? "—"
    : `${v >= 0 ? "+" : "−"}${Math.abs(v) >= 100 ? Math.round(Math.abs(v)) : Math.abs(v).toFixed(1)}%`;

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const r = e!.contentRect;
      setSize({ w: Math.round(r.width), h: Math.round(r.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/** Category heatmap: area = market cap, colour = 24h change (CoinGecko /coins/categories). */
export function Heatmap() {
  const [group, setGroup] = useState<HeatGroup>("tokenized");
  const [asTable, setAsTable] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const money = useMoney();
  const q = useQuery({
    queryKey: ["heatmap", group],
    queryFn: () => fetchJson<HeatmapData>(`/api/market/heatmap?group=${group}`),
    staleTime: 120_000,
    refetchInterval: 300_000,
  });
  const cells = useMemo(() => q.data?.cells ?? [], [q.data]);
  const [boxRef, box] = useSize<HTMLDivElement>();
  const rects = useMemo(
    () =>
      box.w && box.h
        ? squarify(
            cells.map((c) => c.marketCapUsd),
            box.w,
            box.h,
          )
        : [],
    [cells, box.w, box.h],
  );
  const shown = cells.find((c) => c.id === active) ?? cells[0] ?? null;

  return (
    <section aria-labelledby="heatmap-h" className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="heatmap-h" className="text-sm font-semibold">
          Category heatmap
        </h2>
        <div className="flex flex-wrap items-center gap-1.5">
          <div role="group" aria-label="Heatmap group" className="flex gap-1">
            {HEAT_GROUPS.map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={group === g}
                onClick={() => {
                  setGroup(g);
                  setActive(null);
                }}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium ring-1 ring-white/10",
                  group === g ? "bg-foreground text-background" : "hover:bg-muted text-muted-foreground",
                )}
              >
                {HEAT_GROUP_LABEL[g]}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-pressed={asTable}
            onClick={() => setAsTable((v) => !v)}
            className="text-muted-foreground hover:text-foreground rounded-full px-2 py-1 text-xs underline-offset-2 hover:underline"
          >
            {asTable ? "Show as map" : "Show as table"}
          </button>
        </div>
      </div>

      {q.isError ? (
        <div className="rounded-2xl border border-dashed p-6 text-center text-sm">
          Couldn&apos;t load categories.{" "}
          <button type="button" className="underline" onClick={() => void q.refetch()}>
            Try again
          </button>
        </div>
      ) : asTable ? (
        <HeatTable cells={cells} />
      ) : (
        <>
          <div
            ref={boxRef}
            className={cn(
              "relative h-[420px] overflow-hidden rounded-2xl bg-white/[0.02] sm:h-[340px]",
              q.isPending && "animate-pulse",
            )}
            role="list"
            aria-label={`${HEAT_GROUP_LABEL[group]}: size is market cap, colour is 24h change`}
            onMouseLeave={() => setActive(null)}
          >
            {cells.map((c, i) => {
              const r = rects[i];
              if (!r || r.w < 2 || r.h < 2) return null;
              const step = heatStep(c.change24hPct);
              const big = r.w > 86 && r.h > 44;
              const mid = !big && r.w > 52 && r.h > 30;
              const label = `${c.name}: ${pct(c.change24hPct)} in 24h, market cap ${money(c.marketCapUsd, { compact: true })}${c.tab ? ". Opens the screener" : ""}`;
              const style = {
                left: r.x + 1,
                top: r.y + 1,
                width: r.w - 2,
                height: r.h - 2,
                background: c.change24hPct === null ? "transparent" : FILL[step],
              };
              const body = (
                <>
                  {(big || mid) && (
                    <span className={cn("block truncate font-semibold", big ? "text-xs" : "text-[10px]")}>
                      {c.name}
                    </span>
                  )}
                  {(big || mid) && (
                    <span
                      className={cn(
                        "block font-mono tabular-nums",
                        big ? "text-sm font-bold" : "text-[10px]",
                      )}
                    >
                      {pct(c.change24hPct)}
                    </span>
                  )}
                </>
              );
              const cls = cn(
                "focus-visible:ring-ring absolute overflow-hidden rounded-[4px] p-1.5 text-left outline-none focus-visible:z-10 focus-visible:ring-2",
                INK[step] ?? "text-foreground",
                c.change24hPct === null && "border border-dashed border-white/20",
                active === c.id && "ring-foreground/70 z-10 ring-2",
              );
              const events = {
                onMouseEnter: () => setActive(c.id),
                onFocus: () => setActive(c.id),
              };
              return (
                <div role="listitem" key={c.id}>
                  {c.tab ? (
                    <Link
                      href={`/analyst?class=${c.tab}`}
                      aria-label={label}
                      className={cls}
                      style={style}
                      {...events}
                    >
                      {body}
                    </Link>
                  ) : (
                    <span
                      role="img"
                      tabIndex={0}
                      aria-label={label}
                      className={cls}
                      style={style}
                      {...events}
                    >
                      {body}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Readout for the hovered/focused/tapped cell (the map's tooltip, also on touch). */}
          <div
            role="status"
            className="min-h-[44px] rounded-xl bg-white/[0.03] px-3 py-2 text-xs ring-1 ring-white/[0.06]"
          >
            {shown ? (
              <span className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <span className="font-semibold">{shown.name}</span>
                <span>
                  24h{" "}
                  <span
                    className={cn(
                      "font-mono font-semibold tabular-nums",
                      (shown.change24hPct ?? 0) >= 0 ? "text-safe" : "text-danger",
                    )}
                  >
                    {pct(shown.change24hPct)}
                  </span>
                  {shown.changeSource === "coins" && (
                    <span className="text-muted-foreground"> (from its coins)</span>
                  )}
                </span>
                <span>
                  Mkt cap{" "}
                  <span className="font-mono tabular-nums">
                    {money(shown.marketCapUsd, { compact: true })}
                  </span>
                </span>
                {shown.volume24hUsd !== null && (
                  <span>
                    24h vol{" "}
                    <span className="font-mono tabular-nums">
                      {money(shown.volume24hUsd, { compact: true })}
                    </span>
                  </span>
                )}
                {shown.topCoins.length > 0 && (
                  <span className="text-muted-foreground">Top: {shown.topCoins.join(", ")}</span>
                )}
                {shown.tab && (
                  <Link href={`/analyst?class=${shown.tab}`} className="text-primary hover:underline">
                    Open in screener →
                  </Link>
                )}
              </span>
            ) : (
              <span className="text-muted-foreground">Loading categories…</span>
            )}
          </div>
        </>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[10px]" aria-label="Colour scale: 24h change">
          <span className="text-muted-foreground">24h change</span>
          <span className="flex gap-[2px]">
            {LEGEND.map((l) => (
              <span key={l.step} className="flex flex-col items-center gap-0.5">
                <span
                  aria-hidden
                  className="block h-2.5 w-9 rounded-[3px]"
                  style={{ background: FILL[l.step] }}
                />
                <span className="text-muted-foreground font-mono">{l.label}</span>
              </span>
            ))}
          </span>
        </div>
        <ApiTag section="analyst.heatmap" />
      </div>
      <p className="text-muted-foreground text-[11px]">
        Size is market cap, colour is 24h change; a dashed outline means CoinGecko has no 24h change for it.
        Categories overlap (a coin can sit in several), so sizes don&apos;t add up. When CoinGecko&apos;s
        category figure jumps because coins joined or left, the change is recomputed from the category&apos;s
        own coins.
      </p>
    </section>
  );
}

function HeatTable({ cells }: { cells: HeatCell[] }) {
  const money = useMoney();
  return (
    <div className="overflow-x-auto rounded-2xl ring-1 ring-white/[0.06]">
      <table className="w-full text-sm">
        <caption className="sr-only">Categories by market cap</caption>
        <thead className="text-muted-foreground bg-white/[0.03] text-left text-[11px] uppercase">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">
              Category
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Market cap
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              24h
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              24h volume
            </th>
          </tr>
        </thead>
        <tbody className="divide-border/60 divide-y">
          {cells.map((c) => (
            <tr key={c.id}>
              <td className="px-3 py-1.5">
                {c.tab ? (
                  <Link href={`/analyst?class=${c.tab}`} className="hover:underline">
                    {c.name}
                  </Link>
                ) : (
                  c.name
                )}
              </td>
              <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                {money(c.marketCapUsd, { compact: true })}
              </td>
              <td
                className={cn(
                  "px-3 py-1.5 text-right font-mono tabular-nums",
                  c.change24hPct === null ? "" : c.change24hPct >= 0 ? "text-safe" : "text-danger",
                )}
              >
                {pct(c.change24hPct)}
                {c.changeSource === "coins" && <span className="text-muted-foreground">*</span>}
              </td>
              <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                {c.volume24hUsd === null ? "—" : money(c.volume24hUsd, { compact: true })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {cells.some((c) => c.changeSource === "coins") && (
        <p className="text-muted-foreground px-3 py-2 text-[11px]">
          * Recomputed from the category&apos;s coins.
        </p>
      )}
    </div>
  );
}
