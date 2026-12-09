"use client";

import {
  ArrowRight,
  BarChart3,
  Download,
  Gauge,
  GitCompareArrows,
  LayoutGrid,
  ListFilter,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { ApiTag } from "@/components/api/ApiTag";
import { FILL } from "@/components/analyst/Heatmap";
import { TokenAvatar } from "@/components/token/TokenAvatar";
import type { AssetRow } from "@/lib/assets/types";
import { useMoney } from "@/lib/client/rates";
import { heatStep } from "@/lib/market/categories";
import { squarify } from "@/lib/market/treemap";
import { cn } from "@/lib/utils";
import { ChapterHeading } from "./Chapter";
import { useHeatmapData, useOverview, useScreener } from "./landingData";

/** Same validated dark categorical colours and dashes as the Compare screen. */
const SERIES = [
  { color: "#338ced", dash: "" },
  { color: "#e76624", dash: "6 4" },
  { color: "#00a888", dash: "2 3" },
];

const pct = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v) ? "—" : `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}%`;

const FEATURES = [
  {
    Icon: ListFilter,
    title: "Screener",
    body: "Every Solana memecoin and tokenized asset in one sortable table. Filter by class, issuer, score, liquidity and volume.",
  },
  {
    Icon: Gauge,
    title: "Market strip",
    body: "Total crypto market cap, BTC dominance, DeFi share, Fear & Greed and the tokenized-stock market, always on top.",
  },
  {
    Icon: LayoutGrid,
    title: "Category heatmap",
    body: "The market by sector, sized by market cap. When CoinGecko's category figure jumps because coins joined, we recompute it from the coins themselves.",
  },
  {
    Icon: GitCompareArrows,
    title: "Compare",
    body: "Up to three assets on one chart, rebased to 0%, with 14 side-by-side metrics. A memecoin next to Tesla, if you like.",
  },
  {
    Icon: Download,
    title: "CSV export",
    body: "Download exactly what you filtered, up to 5,000 rows, stamped “Data by CoinGecko API” with the time.",
  },
  {
    Icon: RefreshCw,
    title: "One watchlist",
    body: "Swipe right on your phone, find it in Analyst on your laptop. Same scores, same data, both modes.",
  },
];

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-[22px] bg-[#0d0d11] shadow-2xl ring-1 ring-white/10">
      <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-2.5">
        <span className="flex gap-1.5" aria-hidden>
          <span className="size-2.5 rounded-full bg-[#ff5f57]/80" />
          <span className="size-2.5 rounded-full bg-[#febc2e]/80" />
          <span className="size-2.5 rounded-full bg-[#28c840]/80" />
        </span>
        <span className="text-muted-foreground mx-auto rounded-md bg-white/[0.04] px-3 py-0.5 font-mono text-[11px]">
          tailswipe / analyst
        </span>
        <span className="text-safe flex items-center gap-1 text-[10px] font-black tracking-widest">
          <span className="bg-safe size-1.5 animate-pulse rounded-full" aria-hidden /> LIVE
        </span>
      </div>
      <div className="space-y-3 p-3 sm:p-4">{children}</div>
    </div>
  );
}

function MiniStrip() {
  const money = useMoney();
  const o = useOverview().data;
  const items: { label: string; value: React.ReactNode }[] = [
    {
      label: "Crypto market cap",
      value: o?.totalMarketCapUsd != null ? money(o.totalMarketCapUsd, { compact: true }) : null,
    },
    { label: "BTC dominance", value: o?.btcDominancePct != null ? `${o.btcDominancePct.toFixed(1)}%` : null },
    {
      label: "Fear & Greed",
      value: o?.fearGreed ? (
        <>
          {o.fearGreed.value}{" "}
          <span className="text-muted-foreground font-sans text-[11px] font-semibold">
            {o.fearGreed.label}
          </span>
        </>
      ) : null,
    },
    {
      label: "Tokenized stocks",
      value: o?.tokenizedStocks ? money(o.tokenizedStocks.marketCapUsd, { compact: true }) : null,
    },
  ];
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {items.map((i) => (
        <div key={i.label} className="rounded-xl bg-white/[0.03] px-3 py-2 ring-1 ring-white/[0.05]">
          <dt className="text-muted-foreground truncate text-[10px] font-semibold tracking-wide uppercase">
            {i.label}
          </dt>
          <dd className="mt-0.5 truncate font-mono text-sm font-bold tabular-nums">
            {i.value ?? (
              <span className="bg-muted/50 inline-block h-4 w-16 animate-pulse rounded align-middle" />
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function MiniTable({ rows }: { rows: AssetRow[] }) {
  const money = useMoney();
  return (
    <div className="overflow-hidden rounded-xl ring-1 ring-white/[0.05]">
      <table className="w-full text-left text-xs">
        <caption className="sr-only">
          The six tokenized stocks on Solana with the most 24h volume, green Quality Score only
        </caption>
        <thead className="text-muted-foreground bg-white/[0.03] text-[10px] tracking-wide uppercase">
          <tr>
            <th scope="col" className="px-3 py-2 font-semibold">
              Asset
            </th>
            <th scope="col" className="px-2 py-2 text-right font-semibold max-sm:hidden">
              Price
            </th>
            <th scope="col" className="px-2 py-2 text-right font-semibold">
              24h
            </th>
            <th scope="col" className="px-3 py-2 text-right font-semibold">
              Quality
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0
            ? [0, 1, 2, 3, 4, 5].map((i) => (
                <tr key={i} aria-hidden>
                  <td colSpan={4} className="px-3 py-2">
                    <span className="bg-muted/40 block h-6 animate-pulse rounded" />
                  </td>
                </tr>
              ))
            : rows.map((r) => (
                <tr key={r.id} className="border-t border-white/[0.04]">
                  <th scope="row" className="px-3 py-1.5 font-normal">
                    <span className="flex items-center gap-2">
                      <TokenAvatar src={r.imageUrl} symbol={r.symbol} size={22} />
                      <span className="min-w-0">
                        <span className="block truncate font-bold">{r.symbol}</span>
                        <span className="text-muted-foreground block truncate text-[10px]">
                          {r.rwa?.issuerName}
                        </span>
                      </span>
                    </span>
                  </th>
                  <td className="px-2 py-1.5 text-right font-mono tabular-nums max-sm:hidden">
                    {money(r.priceUsd, { subscript: true })}
                  </td>
                  <td
                    className={cn(
                      "px-2 py-1.5 text-right font-mono tabular-nums",
                      (r.change24hPct ?? 0) >= 0 ? "text-safe" : "text-danger",
                    )}
                  >
                    {pct(r.change24hPct)}
                  </td>
                  <td className="px-3 py-1.5">
                    <span className="flex justify-end">
                      {r.score && (
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 font-mono text-[11px] font-black tabular-nums ring-1",
                            r.score.level === "green"
                              ? "bg-safe/15 text-safe ring-safe/30"
                              : r.score.level === "yellow"
                                ? "bg-warn/15 text-warn ring-warn/30"
                                : "bg-danger/15 text-danger ring-danger/30",
                          )}
                          aria-label={`Quality Score ${r.score.score} of 100`}
                        >
                          {r.score.score}
                        </span>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
}

function MiniHeatmap() {
  const cells = (useHeatmapData("tokenized").data?.cells ?? [])
    .filter((c) => c.marketCapUsd > 0)
    .slice(0, 12);
  const rects = squarify(
    cells.map((c) => c.marketCapUsd),
    100,
    100,
  );
  return (
    <figure className="flex h-full flex-col">
      <figcaption className="text-muted-foreground mb-1.5 text-[10px] font-semibold tracking-wide uppercase">
        Tokenized assets by category · 24h
      </figcaption>
      <div className="relative min-h-[170px] flex-1 overflow-hidden rounded-xl bg-white/[0.02]">
        {cells.length === 0 ? (
          <span className="bg-muted/40 absolute inset-0 animate-pulse" aria-hidden />
        ) : (
          <ul aria-label="Tokenized categories, sized by market cap">
            {cells.map((c, i) => {
              const r = rects[i];
              const big = r.w * r.h > 380;
              return (
                <li
                  key={c.id}
                  className="absolute"
                  style={{ left: `${r.x}%`, top: `${r.y}%`, width: `${r.w}%`, height: `${r.h}%`, padding: 1 }}
                >
                  <span
                    className="flex size-full flex-col justify-end overflow-hidden rounded-[5px] p-1.5"
                    style={{
                      background: c.change24hPct === null ? "transparent" : FILL[heatStep(c.change24hPct)],
                      outline: c.change24hPct === null ? "1px dashed rgba(255,255,255,.2)" : undefined,
                    }}
                    title={`${c.name}: ${pct(c.change24hPct)}`}
                  >
                    <span className={cn("leading-tight", big ? "" : "sr-only")}>
                      <span className="block truncate text-[10px] font-bold">
                        {c.name.replace(/^Tokenized /, "")}
                      </span>
                      <span className="block font-mono text-[10px] tabular-nums">{pct(c.change24hPct)}</span>
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </figure>
  );
}

function MiniCompare({ rows }: { rows: AssetRow[] }) {
  const series = rows
    .filter((r) => (r.sparkline7d?.length ?? 0) > 10)
    .slice(0, 3)
    .map((r) => {
      const s = r.sparkline7d!.filter((v) => v > 0);
      const base = s[0];
      return { row: r, pts: s.map((v) => (v / base - 1) * 100) };
    });
  const all = series.flatMap((s) => s.pts);
  const lo = Math.min(0, ...all);
  const hi = Math.max(0, ...all);
  const span = hi - lo || 1;
  const W = 300;
  const H = 120;
  const y = (v: number) => H - 6 - ((v - lo) / span) * (H - 12);
  return (
    <figure>
      <figcaption className="text-muted-foreground mb-1.5 text-[10px] font-semibold tracking-wide uppercase">
        Compare · 7 days, rebased to 0%
      </figcaption>
      <div className="rounded-xl bg-white/[0.02] p-2 ring-1 ring-white/[0.05]">
        {series.length === 0 ? (
          <span className="bg-muted/40 block h-[120px] animate-pulse rounded-lg" aria-hidden />
        ) : (
          <>
            <svg
              viewBox={`0 0 ${W} ${H}`}
              preserveAspectRatio="none"
              className="h-[120px] w-full"
              role="img"
              aria-label={`7-day change: ${series.map((s) => `${s.row.symbol} ${pct(s.pts.at(-1))}`).join(", ")}`}
            >
              <line
                x1={0}
                x2={W}
                y1={y(0)}
                y2={y(0)}
                stroke="rgba(255,255,255,.18)"
                strokeDasharray="2 4"
                vectorEffect="non-scaling-stroke"
              />
              {series.map((s, i) => (
                <polyline
                  key={s.row.id}
                  fill="none"
                  stroke={SERIES[i].color}
                  strokeWidth={2}
                  strokeDasharray={SERIES[i].dash}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  points={s.pts.map((v, k) => `${(k / (s.pts.length - 1)) * W},${y(v)}`).join(" ")}
                />
              ))}
            </svg>
            <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px]" aria-hidden>
              {series.map((s, i) => (
                <li key={s.row.id} className="flex items-center gap-1.5">
                  <svg width="18" height="6" aria-hidden>
                    <line
                      x1="0"
                      x2="18"
                      y1="3"
                      y2="3"
                      stroke={SERIES[i].color}
                      strokeWidth="2"
                      strokeDasharray={SERIES[i].dash}
                    />
                  </svg>
                  <span className="font-semibold">{s.row.symbol}</span>
                  <span className="text-muted-foreground font-mono tabular-nums">{pct(s.pts.at(-1))}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </figure>
  );
}

/** Chapter 03: Analyst mode, the desktop view of the same live data. */
export function AnalystChapter() {
  const q = useScreener("class=stock&level=green&sort=volume&dir=desc&limit=6");
  const rows = q.data?.rows ?? [];
  const total = useScreener("class=all&limit=1").data;
  return (
    <section
      id="analyst"
      aria-labelledby="analyst-h"
      className="relative mx-auto w-full max-w-6xl scroll-mt-6 space-y-10 px-5 py-20 outline-none"
    >
      <div
        aria-hidden
        className="bg-safe/[0.06] pointer-events-none absolute top-24 left-1/2 -z-10 h-[460px] w-[980px] -translate-x-1/2 rounded-full blur-3xl"
      />
      <ChapterHeading
        id="analyst-h"
        no="03"
        kicker="Analyst mode"
        tone="safe"
        title="Swipe on your phone."
        accent="Study on your laptop."
      >
        Same data, same scores, a different pace. Analyst mode puts{" "}
        {total && !total.loading ? (
          <strong className="text-foreground">{total.total.toLocaleString("en-US")} assets</strong>
        ) : (
          "every asset"
        )}{" "}
        in one screener, with the whole market above it. For traders who want to see the board before they
        pick a card.
      </ChapterHeading>

      <div className="grid items-start gap-6 lg:grid-cols-[1.55fr_1fr] [&>*]:min-w-0">
        <Frame>
          <MiniStrip />
          <div className="grid gap-3 md:grid-cols-[1.35fr_1fr] [&>*]:min-w-0">
            <MiniTable rows={rows} />
            <MiniHeatmap />
          </div>
          <MiniCompare rows={rows} />
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="flex flex-wrap gap-1.5">
              <ApiTag section="analyst.screener" />
              <ApiTag section="analyst.heatmap" />
            </span>
            <CoinGeckoAttribution />
          </div>
        </Frame>

        <div className="space-y-4">
          <div className="bg-card rounded-[28px] p-6 ring-1 ring-white/[0.07]">
            <p className="text-safe text-xs font-bold tracking-[0.16em] uppercase">
              What you&apos;re looking at
            </p>
            <p className="mt-2 text-lg leading-snug font-bold">
              A live, shrunk-down Analyst screen: the busiest tokenized stocks on Solana that earn a green
              Quality Score, the tokenized market by category, and how the top three moved this week.
            </p>
            <p className="text-muted-foreground mt-3 text-sm">
              Every number above came from the CoinGecko API a moment ago. Turn on “Show API” in the app to
              see which endpoint fed each section.
            </p>
          </div>
          <div className="bg-card rounded-[28px] p-6 ring-1 ring-white/[0.07]">
            <p className="text-honey text-xs font-bold tracking-[0.16em] uppercase">Why we recompute</p>
            <p className="mt-2 text-sm">
              CoinGecko&apos;s own figure for one tokenized category once showed{" "}
              <span className="text-safe font-mono font-bold">+131%</span> in a day. Its coins had moved{" "}
              <span className="font-mono font-bold">+0.5%</span>: new coins had joined the category. Above
              25%, Tailswipe rebuilds the number from the coins themselves, and says so.
            </p>
          </div>
          <Link
            href="/analyst"
            className="bg-safe text-safe-foreground flex items-center justify-center gap-2 rounded-full px-6 py-3.5 font-black hover:brightness-110"
          >
            <BarChart3 className="size-5" aria-hidden /> Open Analyst mode
          </Link>
        </div>
      </div>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Analyst features">
        {FEATURES.map((f) => (
          <li key={f.title} className="bg-card/70 flex gap-4 rounded-3xl p-5 ring-1 ring-white/[0.06]">
            <span className="bg-safe/12 text-safe grid size-10 shrink-0 place-items-center rounded-xl">
              <f.Icon className="size-5" aria-hidden />
            </span>
            <span>
              <span className="block font-bold">{f.title}</span>
              <span className="text-muted-foreground mt-1 block text-sm">{f.body}</span>
            </span>
          </li>
        ))}
      </ul>

      <p className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link
          href="/analyst/compare"
          className="text-foreground inline-flex items-center gap-1 font-semibold hover:underline"
        >
          Try Compare <ArrowRight className="size-4" aria-hidden />
        </Link>
        <span aria-hidden>·</span>
        <Link href="/analyst?class=stock" className="text-foreground font-semibold hover:underline">
          Screen tokenized stocks
        </Link>
      </p>
    </section>
  );
}
