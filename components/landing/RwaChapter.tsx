"use client";

import { m, useInView, useMotionValueEvent, useReducedMotion, useScroll } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  Clock3,
  Coins,
  Gem,
  Globe2,
  Landmark,
  LineChart,
  Rocket,
} from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { ApiTag } from "@/components/api/ApiTag";
import { SafetyGauge } from "@/components/safety/SafetyGauge";
import { TokenAvatar } from "@/components/token/TokenAvatar";
import { tradableLabel } from "@/lib/assets/links";
import type { AssetRow, AssetTab } from "@/lib/assets/types";
import { useLocalText, useMoney } from "@/lib/client/rates";
import { useMinuteClock } from "@/lib/client/useMinuteClock";
import { formatUnits, trackingText } from "@/lib/rwa/display";
import { marketStatus } from "@/lib/rwa/marketHours";
import { RWA_CONFIG } from "@/lib/safety/rwa";
import { cn } from "@/lib/utils";
import { ChapterHeading } from "./Chapter";
import { useAssetDetail, useCountUp, useOverview, useScreener } from "./landingData";

const CLASSES: { tab: AssetTab; label: string; Icon: typeof Landmark; blurb: string }[] = [
  { tab: "stock", label: "Stocks", Icon: LineChart, blurb: "Tesla, Nvidia, Coinbase…" },
  { tab: "etf", label: "ETFs", Icon: Coins, blurb: "S&P 500, Nasdaq, gold ETFs…" },
  { tab: "commodity", label: "Commodities", Icon: Gem, blurb: "Gold and silver, token by token" },
  { tab: "pre_ipo", label: "Pre-IPO", Icon: Rocket, blurb: "Kalshi, Polymarket, Anduril…" },
];

const FACTORS: { key: keyof typeof RWA_CONFIG.weights; label: string; hint: string }[] = [
  { key: "issuer", label: "Recognised issuer", hint: "Is the issuer on CoinGecko's RWA issuer list?" },
  { key: "liquidity", label: "Solana liquidity", hint: "Can you actually buy and sell it on Solana?" },
  {
    key: "tracking",
    label: "Tracks the market",
    hint: "Is its price in line with the average across versions?",
  },
  { key: "volume", label: "24h volume on Solana", hint: "Is anyone trading it?" },
  { key: "venues", label: "Trading venues", hint: "How many places trade this asset?" },
  { key: "holders", label: "Holders", hint: "How many wallets hold it?" },
];

const pct = (v: number | null) => (v === null ? "—" : `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}%`);

function Stat({
  value,
  label,
  sub,
  format,
}: {
  value: number | null | undefined;
  label: string;
  sub: React.ReactNode;
  format: (n: number) => string;
}) {
  const [ref, shown] = useCountUp(value);
  return (
    <div className="bg-card/80 min-w-0 rounded-3xl p-4 ring-1 ring-white/[0.07] sm:p-5">
      <dt className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">{label}</dt>
      <dd className="mt-2">
        <span
          ref={ref}
          className="block truncate font-mono text-2xl font-black tracking-tight tabular-nums sm:text-4xl"
        >
          {shown === null ? (
            <span className="bg-muted/60 inline-block h-8 w-24 animate-pulse rounded-lg align-middle" />
          ) : (
            format(shown)
          )}
        </span>
        <span className="text-muted-foreground mt-1 block text-xs sm:text-sm">{sub}</span>
      </dd>
    </div>
  );
}

function ClassTile({ tab, label, Icon, blurb }: (typeof CLASSES)[number]) {
  const money = useMoney();
  const q = useScreener(`class=${tab}&limit=3&sort=volume&dir=desc`);
  const rows = q.data?.rows ?? [];
  return (
    <li className="bg-card relative flex flex-col overflow-hidden rounded-[28px] p-5 ring-1 ring-white/[0.07]">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-xl bg-sky-400/15 text-sky-300">
            <Icon className="size-4.5" aria-hidden />
          </span>
          <span className="text-lg font-black">{label}</span>
        </span>
        {q.data && !q.data.loading && (
          <span className="text-muted-foreground font-mono text-xs tabular-nums">
            {q.data.total.toLocaleString("en-US")} live
          </span>
        )}
      </div>
      <p className="text-muted-foreground mt-1 text-sm">{blurb}</p>
      <ul className="mt-4 flex-1 space-y-2" aria-label={`Top ${label.toLowerCase()} by 24h volume`}>
        {rows.length === 0
          ? [0, 1, 2].map((i) => (
              <li key={i} className="bg-muted/40 h-10 animate-pulse rounded-xl" aria-hidden />
            ))
          : rows.map((r) => (
              <li key={r.id} className="flex items-center gap-2.5">
                <TokenAvatar src={r.imageUrl} symbol={r.symbol} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{r.symbol}</span>
                  <span className="text-muted-foreground block truncate text-[11px]">
                    {r.rwa?.underlyingName ?? r.name} · {r.rwa?.issuerName}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block font-mono text-sm tabular-nums">
                    {money(r.priceUsd, { subscript: true })}
                  </span>
                  <span
                    className={cn(
                      "block font-mono text-[11px] tabular-nums",
                      (r.change24hPct ?? 0) >= 0 ? "text-safe" : "text-danger",
                    )}
                  >
                    {pct(r.change24hPct)}
                  </span>
                </span>
              </li>
            ))}
      </ul>
      <div className="mt-4 flex items-center justify-between gap-2 text-sm font-bold">
        <Link href={`/swipe?class=${tab}`} className="inline-flex items-center gap-1 hover:underline">
          Swipe {label} <ArrowRight className="size-4" aria-hidden />
        </Link>
        <Link href={`/analyst?class=${tab}`} className="text-muted-foreground hover:text-foreground text-xs">
          Screen all
        </Link>
      </div>
    </li>
  );
}

const LEVEL_TONE = {
  green: { hl: "bg-safe/[0.08] ring-safe/40", text: "text-safe", dot: "bg-safe" },
  yellow: { hl: "bg-warn/[0.08] ring-warn/40", text: "text-warn", dot: "bg-warn" },
  red: { hl: "bg-danger/[0.08] ring-danger/40", text: "text-danger", dot: "bg-danger" },
} as const;

/**
 * "One stock. Many tokens.": every Solana version of Tesla, live, ranked by Quality Score. As the
 * visitor scrolls, a highlight walks down the ranking (and back up when they scroll up), opening
 * each version's main reason, so the difference between versions reads as a story.
 */
function OneStockManyTokens() {
  const money = useMoney();
  const t = useLocalText();
  const q = useAssetDetail("tesla-xstock");
  const d = q.data;
  const versions: AssetRow[] = d
    ? [d.row, ...d.siblings]
        .filter((r) => r.solanaMint && r.score)
        .sort((a, b) => (b.score?.score ?? 0) - (a.score?.score ?? 0))
        .slice(0, 5)
    : [];
  const ref = d?.row.rwa?.referencePriceUsd ?? null;
  const listRef = useRef<HTMLOListElement>(null);
  const [scrolled, setScrolled] = useState(0);
  const [pointed, setPointed] = useState<number | null>(null);
  const n = versions.length;
  const { scrollYProgress } = useScroll({ target: listRef, offset: ["start 85%", "end 35%"] });
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    setScrolled(Math.min(Math.max(n, 1) - 1, Math.max(0, Math.floor(p * n))));
  });
  const active = pointed ?? scrolled;
  // Same order as the card: the first reason is the main one.
  const activeRow = versions[active];

  return (
    <div className="bg-card rounded-[32px] p-5 ring-1 ring-white/[0.07] sm:p-7">
      <p className="text-xs font-bold tracking-[0.16em] text-sky-300 uppercase">Live example</p>
      <h3 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
        One stock. {n ? `${n} tokens.` : "Many tokens."}{" "}
        <span className="text-muted-foreground">Not equal.</span>
      </h3>
      <p className="text-muted-foreground mt-2 text-sm">
        Every Tesla token on Solana right now, from different issuers, ranked by Quality Score.
        {ref !== null && (
          <>
            {" "}
            Market average across tokenized versions:{" "}
            <span className="text-foreground font-mono font-semibold">{money(ref)}</span>.
          </>
        )}
      </p>
      <ol
        ref={listRef}
        className="relative mt-5 space-y-2"
        aria-label="Tesla tokens on Solana by Quality Score"
        onPointerLeave={() => setPointed(null)}
      >
        {n === 0
          ? [0, 1, 2, 3].map((i) => (
              <li key={i} className="bg-muted/40 h-16 animate-pulse rounded-2xl" aria-hidden />
            ))
          : versions.map((r, i) => {
              const tl = tradableLabel(r);
              const on = i === active;
              const tone = LEVEL_TONE[r.score?.level ?? "yellow"];
              return (
                <li key={r.id} className="relative" onPointerEnter={() => setPointed(i)}>
                  {/* Per-row highlight that fades between rows (a shared layout animation would
                      re-measure the page mid-scroll and cancel smooth scrolling to later sections). */}
                  <span
                    aria-hidden
                    className={cn(
                      "absolute inset-0 rounded-2xl ring-1 transition-[opacity,transform] duration-500 ease-out",
                      tone.hl,
                      on ? "scale-100 opacity-100" : "scale-[0.98] opacity-0",
                    )}
                  />
                  <Link
                    href={`/asset/${r.id}`}
                    onFocus={() => setPointed(i)}
                    onBlur={() => setPointed(null)}
                    className={cn(
                      "relative flex flex-col rounded-2xl p-3 ring-1 ring-white/[0.06] transition-[opacity,background-color] duration-300",
                      on ? "" : "hover:bg-white/[0.03]",
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <span
                        className={cn(
                          "w-4 font-mono text-xs transition-colors",
                          on ? tone.text : "text-muted-foreground",
                        )}
                      >
                        {i + 1}
                      </span>
                      <span
                        className={cn("shrink-0 transition-[filter] duration-300", on ? "" : "grayscale")}
                      >
                        <TokenAvatar src={r.imageUrl} symbol={r.symbol} size={36} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate font-bold">{r.rwa?.issuerName}</span>
                          {r.rwa?.issuerRecognized && (
                            <BadgeCheck
                              className="size-4 shrink-0 text-sky-400"
                              aria-label="Recognised issuer"
                            />
                          )}
                          {i === 0 && (
                            <span className="bg-safe text-safe-foreground shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black tracking-wide uppercase max-sm:hidden">
                              Top quality
                            </span>
                          )}
                        </span>
                        <span className="text-muted-foreground block truncate font-mono text-[11px]">
                          {r.symbol} · liq {money(r.solanaLiquidityUsd, { compact: true })} · vs avg{" "}
                          {trackingText(r.rwa?.trackingPct ?? null)} · {tl.text}
                        </span>
                      </span>
                      {r.score && (
                        <m.span
                          animate={{ scale: on ? 1.08 : 0.92 }}
                          transition={{ type: "spring", stiffness: 300, damping: 22 }}
                          className="shrink-0"
                        >
                          <SafetyGauge level={r.score.level} score={r.score.score} size={46} kind="quality" />
                        </m.span>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
      </ol>
      {/* One fixed-size box for the highlighted version's main reason: the page height never
          changes while scrolling (a growing row would cancel smooth scrolling to later sections). */}
      <div className="mt-3 flex min-h-[64px] items-start gap-2.5 rounded-2xl bg-white/[0.03] px-4 py-3 text-sm ring-1 ring-white/[0.06]">
        {activeRow?.score ? (
          <p key={activeRow.id} className="ts-pop flex items-start gap-2.5">
            <span
              className={cn("mt-1.5 size-2 shrink-0 rounded-full", LEVEL_TONE[activeRow.score.level].dot)}
              aria-hidden
            />
            <span>
              <span className="font-semibold">
                {activeRow.rwa?.issuerName} · {activeRow.score.score}:
              </span>{" "}
              <span className="text-foreground/85">
                {activeRow.score.reasons[0] ? t(activeRow.score.reasons[0].text) : "No standout factor."}
              </span>
            </span>
          </p>
        ) : (
          <span className="bg-muted/40 h-5 w-2/3 animate-pulse rounded" aria-hidden />
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <ApiTag section="rwa.detail" />
          <CoinGeckoAttribution />
        </span>
        {n > 1 && (
          <span className="text-muted-foreground text-xs" aria-hidden>
            Scroll to step through each version
          </span>
        )}
      </div>
    </div>
  );
}

function QualityBars() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-15% 0px" });
  const reduced = useReducedMotion() ?? false;
  return (
    <div ref={ref} className="bg-card rounded-[32px] p-5 ring-1 ring-white/[0.07] sm:p-7">
      <p className="text-xs font-bold tracking-[0.16em] text-sky-300 uppercase">
        Asset Quality Score · 0–100
      </p>
      <h3 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
        Six questions, answered for every version.
      </h3>
      <ul className="mt-5 space-y-3.5">
        {FACTORS.map((f, i) => {
          const w = RWA_CONFIG.weights[f.key] * 100;
          return (
            <li key={f.key}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-semibold">{f.label}</span>
                <span className="font-mono text-sky-300 tabular-nums">{w}%</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/[0.06]">
                <m.div
                  className="h-full rounded-full bg-gradient-to-r from-sky-500 to-sky-300"
                  initial={reduced ? false : { width: 0 }}
                  animate={inView || reduced ? { width: `${w * 4}%` } : undefined}
                  style={reduced ? { width: `${w * 4}%` } : undefined}
                  transition={{ duration: 0.9, delay: 0.08 * i, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
              <p className="text-muted-foreground mt-1 text-xs">{f.hint}</p>
            </li>
          );
        })}
      </ul>
      <div className="bg-danger/[0.08] ring-danger/25 mt-5 rounded-2xl p-3.5 text-sm ring-1">
        <p className="text-danger font-bold">Straight to red, whatever the rest says:</p>
        <p className="text-muted-foreground mt-1">
          an unknown issuer, no Solana liquidity and no Jupiter route, or a price more than 5% off the market
          average.
        </p>
      </div>
    </div>
  );
}

function MarketHoursStrip() {
  const now = useMinuteClock();
  const s = now === null ? null : marketStatus(now);
  const money = useMoney();
  const tsla = useAssetDetail("tesla-xstock").data?.row;
  const units = tsla?.priceUsd ? 1 / tsla.priceUsd : null;
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <div className="bg-card flex items-start gap-3 rounded-3xl p-5 ring-1 ring-white/[0.07]">
        <Clock3
          className={cn("mt-0.5 size-5 shrink-0", s?.open ? "text-safe" : "text-muted-foreground")}
          aria-hidden
        />
        <div>
          <p className="font-bold" role="status">
            {s === null
              ? "US market hours"
              : s.open
                ? "US market is open right now"
                : "US market is closed right now"}
          </p>
          <p className="text-muted-foreground mt-1 text-sm">
            Stock and ETF cards show NYSE hours live, with a countdown. Tokens trade 24/7, so we warn when
            prices may drift and pause buys when there&apos;s no route.
          </p>
        </div>
      </div>
      <div className="bg-card flex items-start gap-3 rounded-3xl p-5 ring-1 ring-white/[0.07]">
        <Coins className="text-honey mt-0.5 size-5 shrink-0" aria-hidden />
        <div>
          <p className="font-bold">
            {money(1, { whole: true })} buys{" "}
            <span className="font-mono">
              {units === null ? "a slice of" : `${formatUnits(units)} ${tsla?.symbol}`}
            </span>
          </p>
          <p className="text-muted-foreground mt-1 text-sm">
            Fractional by default. Tokenized assets are paid in USDC through Jupiter, approved in your own
            wallet. Capped at $100 a buy.
          </p>
        </div>
      </div>
      <div className="bg-card flex items-start gap-3 rounded-3xl p-5 ring-1 ring-white/[0.07]">
        <Globe2 className="mt-0.5 size-5 shrink-0 text-sky-300" aria-hidden />
        <div>
          <p className="font-bold">Honest about what it is</p>
          <p className="text-muted-foreground mt-1 text-sm">
            A tokenized stock is a token from its issuer, not the share itself, and may not be available in
            your country (e.g. not for US persons). Every card and buy sheet says so.
          </p>
        </div>
      </div>
    </div>
  );
}

/** Chapter 02: tokenized stocks, ETFs, commodities and pre-IPO on Solana. */
export function RwaChapter() {
  const money = useMoney();
  const o = useOverview().data;
  const all = useScreener("class=all&limit=1").data;
  const tsla = useAssetDetail("tesla-xstock").data?.row;
  return (
    <section
      id="stocks"
      aria-labelledby="stocks-h"
      className="relative mx-auto w-full max-w-6xl scroll-mt-6 space-y-10 px-5 py-20 outline-none"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute top-10 left-1/2 -z-10 h-[420px] w-[900px] -translate-x-1/2 rounded-full bg-sky-500/[0.07] blur-3xl"
      />
      <ChapterHeading
        id="stocks-h"
        no="02"
        kicker="Real-world assets"
        tone="sky"
        title="Wall Street is on Solana now."
        accent="Swipe it with your eyes open."
      >
        Tokenized stocks, ETFs, gold and even pre-IPO shares trade as Solana tokens, around the clock, from as
        little as {money(1, { whole: true })}. But one stock can have four tokens from four issuers: some deep
        and liquid, some barely trading. Tailswipe gives every version an{" "}
        <strong className="text-foreground">Asset Quality Score</strong>, so you know which one you&apos;re
        buying.
      </ChapterHeading>

      <dl className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat
          label="Tokenized stocks"
          value={o?.tokenizedStocks?.marketCapUsd}
          format={(n) => money(n, { compact: true })}
          sub={
            o?.tokenizedStocks
              ? `market cap across ${o.tokenizedStocks.assets.toLocaleString("en-US")} stocks`
              : "market cap"
          }
        />
        <Stat
          label="All tokenized assets"
          value={o?.tokenizedAll?.marketCapUsd}
          format={(n) => money(n, { compact: true })}
          sub={
            o?.tokenizedAll
              ? `${o.tokenizedAll.assets.toLocaleString("en-US")} assets, every chain`
              : "market cap"
          }
        />
        <Stat
          label="Solana tokens tracked"
          value={all && !all.loading ? (all.counts?.solanaTokens ?? null) : null}
          format={(n) => Math.round(n).toLocaleString("en-US")}
          sub={all ? `from ${all.issuers.length} issuers, scored live` : "scored live"}
        />
        <Stat
          label="Smallest buy"
          value={tsla?.priceUsd ? 1 : null}
          format={(n) => money(n, { whole: true })}
          sub={tsla?.priceUsd ? `= ${formatUnits(1 / tsla.priceUsd)} of a Tesla token` : "a slice of a share"}
        />
      </dl>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Asset classes">
        {CLASSES.map((c) => (
          <ClassTile key={c.tab} {...c} />
        ))}
      </ul>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr] [&>*]:min-w-0">
        <OneStockManyTokens />
        <QualityBars />
      </div>

      <MarketHoursStrip />

      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/swipe?class=stock"
          className="inline-flex items-center gap-2 rounded-full bg-sky-400 px-6 py-3 font-black text-black hover:brightness-110"
        >
          <Landmark className="size-5" aria-hidden /> Swipe tokenized stocks
        </Link>
        <Link
          href="/asset/tesla-xstock"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold ring-1 ring-white/10"
        >
          Open the Tesla page <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
