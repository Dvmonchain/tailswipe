"use client";

import { Activity, AlertTriangle, BadgeCheck, Check, Clock, Droplets, Eye, Info, Landmark, Scale, Users, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Sparkline, StaticSparkline } from "@/components/chart/Sparkline";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { SafetyGauge } from "@/components/safety/SafetyGauge";
import { TokenAvatar } from "@/components/token/TokenAvatar";
import { useCurrency, useLocalText, useMoney } from "@/lib/client/rates";
import { useSettings } from "@/lib/client/settings";
import { useMinuteClock } from "@/lib/client/useMinuteClock";
import { formatMoney } from "@/lib/currency";
import type { FeedCard } from "@/lib/feed/types";
import { formatAgeHours, formatCountCompact } from "@/lib/format";
import { CLASS_LABEL, formatUnits, marketLine, trackingText } from "@/lib/rwa/display";
import { cardReasons } from "@/lib/safety/display";
import type { ReasonTone } from "@/lib/safety/score";
import { cn } from "@/lib/utils";
import { buyBlock, tokenFootnote } from "@/lib/rwa/buyUi";
import { SummaryReader } from "./SummaryReader";
import { useCardFit } from "./useCardFit";

const TONE: Record<ReasonTone, { Icon: typeof Check; className: string; sr: string }> = {
  good: { Icon: Check, className: "text-safe", sr: "Good:" },
  info: { Icon: Info, className: "text-muted-foreground", sr: "Info:" },
  warn: { Icon: AlertTriangle, className: "text-warn", sr: "Warning:" },
  bad: { Icon: X, className: "text-danger", sr: "Risk:" },
};

const LEVEL_GLOW = {
  green:
    "bg-[radial-gradient(120%_60%_at_15%_0%,color-mix(in_oklch,var(--safe)_22%,transparent),transparent_70%)]",
  yellow:
    "bg-[radial-gradient(120%_60%_at_15%_0%,color-mix(in_oklch,var(--warn)_22%,transparent),transparent_70%)]",
  red: "bg-[radial-gradient(120%_60%_at_15%_0%,color-mix(in_oklch,var(--danger)_22%,transparent),transparent_70%)]",
} as const;

const LEVEL_RING = {
  green: "ring-safe/70 shadow-[0_0_28px_-4px_var(--safe)]",
  yellow: "ring-warn/70 shadow-[0_0_28px_-4px_var(--warn)]",
  red: "ring-danger/70 shadow-[0_0_28px_-4px_var(--danger)]",
} as const;

export function ChangePill({
  label,
  pct,
  size = "sm",
}: {
  label: string;
  pct: number | null;
  size?: "sm" | "md";
}) {
  const cls = size === "md" ? "px-2 py-1 text-[13px]" : "px-1.5 py-0.5 text-xs";
  if (pct === null) {
    return (
      <span className={cn("text-muted-foreground rounded-lg bg-white/5 font-mono", cls)}>{label} —</span>
    );
  }
  const up = pct >= 0;
  const txt = `${up ? "+" : ""}${Math.abs(pct) >= 1000 ? Math.round(pct).toLocaleString("en-US") : pct.toFixed(1)}%`;
  return (
    <span
      className={cn(
        "rounded-lg font-mono font-semibold tabular-nums",
        cls,
        up ? "bg-safe/12 text-safe" : "bg-danger/12 text-danger",
      )}
    >
      <span className="font-normal opacity-60">{label} </span>
      {txt}
    </span>
  );
}

/** GeckoTerminal "verified" mark: icon + tooltip instead of a word that gets cut off. */
function VerifiedBadge() {
  return (
    <span
      tabIndex={0}
      role="img"
      aria-label="Verified on GeckoTerminal"
      className="group/vb focus-visible:ring-ring relative shrink-0 rounded-full text-sky-400 outline-none focus-visible:ring-2"
    >
      <BadgeCheck className="size-5 fill-sky-400/20" aria-hidden />
      <span
        aria-hidden
        className="bg-popover text-popover-foreground pointer-events-none absolute top-full left-1/2 z-30 mt-1.5 -translate-x-1/2 rounded-lg px-2 py-1 text-[11px] font-semibold whitespace-nowrap opacity-0 shadow-lg ring-1 ring-white/10 transition-opacity group-hover/vb:opacity-100 group-focus-visible/vb:opacity-100"
      >
        Verified on GeckoTerminal
      </span>
    </span>
  );
}

function Chip({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: string }) {
  // The value's font shrinks to the chip's real width (container query units), never cut off.
  const chars = Math.max(4, [...value].length);
  return (
    <div className="@container min-w-0 rounded-xl bg-white/[0.04] px-2 py-1.5 ring-1 ring-white/[0.06] ring-inset">
      <dt
        className="text-muted-foreground flex items-center gap-1 font-medium tracking-wider whitespace-nowrap uppercase"
        style={{ fontSize: `clamp(8px, calc((100cqw - 16px) / ${(Math.max(4, [...label].length) * 0.74).toFixed(2)}), 10px)` }}
      >
        <Icon className="size-3 shrink-0" aria-hidden />
        {label}
      </dt>
      {/* Long values shrink instead of being cut off. */}
      <dd
        className="font-mono leading-tight font-semibold tracking-tight whitespace-nowrap tabular-nums"
        style={{ fontSize: `clamp(8px, calc(100cqw / ${(chars * 0.62).toFixed(2)}), 13px)` }}
      >
        {value}
      </dd>
    </div>
  );
}

/** Long prices get a smaller font so they are never cut off (the row height is fixed: no layout shift). */
function priceSize(text: string) {
  const n = [...text].length;
  if (n <= 7) return "text-[34px]";
  if (n <= 9) return "text-[30px]";
  if (n <= 11) return "text-[26px]";
  if (n <= 13) return "text-[22px]";
  return "text-[19px]";
}

/** Long names step down one size, then wrap to two balanced lines (full name in the tooltip). */
function nameSize(name: string) {
  const n = [...name].length;
  if (n <= 14) return "text-[26px]";
  if (n <= 20) return "text-[22px]";
  return "text-[19px]";
}

/** Issuer, asset class and underlying ticker under the name of a tokenized-asset card. */
function RwaIdentity({ card }: { card: FeedCard }) {
  const rwa = card.rwa!;
  return (
    <div className="mt-1 flex min-w-0 flex-wrap items-center gap-1">
      <span className="bg-foreground/90 text-background rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase">
        {CLASS_LABEL[card.assetClass ?? "other"]}
      </span>
      {rwa.underlying && rwa.underlying.toUpperCase() !== card.symbol.toUpperCase() && (
        <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] font-semibold ring-1 ring-white/10 ring-inset">
          {rwa.underlying}
        </span>
      )}
      {rwa.issuerName && (
        <span
          className={cn(
            "flex min-w-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset",
            rwa.issuerRecognized
              ? "bg-sky-400/10 text-sky-300 ring-sky-400/25"
              : "bg-warn/10 text-warn ring-warn/30",
          )}
          title={rwa.issuerRecognized ? "Issuer listed on CoinGecko" : "Issuer not listed on CoinGecko"}
        >
          {rwa.issuerRecognized ? (
            <BadgeCheck className="size-3 shrink-0" aria-hidden />
          ) : (
            <AlertTriangle className="size-3 shrink-0" aria-hidden />
          )}
          <span className="break-words">{rwa.issuerName}</span>
        </span>
      )}
    </div>
  );
}

/** Not buyable on Solana right now: say so where the market-hours line would be. */
function ViewOnlyLine({ card }: { card: FeedCard }) {
  const block = card.rwa ? buyBlock(card.rwa) : null;
  if (!block) return null;
  return (
    <p className="text-warn flex items-center gap-1.5 text-[12px] leading-snug font-semibold" role="status">
      <Eye className="size-3.5 shrink-0" aria-hidden />
      View only · {block.label}
    </p>
  );
}

/** "US market open · closes in 2h 05m" (stocks and ETFs). Client-only: it depends on the time. */
function MarketHours({ card }: { card: FeedCard }) {
  const now = useMinuteClock();
  if (now === null || !card.rwa) return <div className="h-4" aria-hidden />;
  const line = marketLine(card.assetClass ?? "other", card.rwa.tradable, now);
  if (!line) return null;
  return (
    <div className="text-[12px] leading-snug" role="status">
      <p
        className={cn(
          "flex items-center gap-1.5 font-semibold",
          line.open ? "text-safe" : "text-muted-foreground",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "inline-block size-2 rounded-full",
            line.open ? "bg-safe animate-pulse" : "bg-muted-foreground/60",
          )}
        />
        {line.text}
      </p>
      {line.note && (
        <p className="text-muted-foreground mt-0.5 text-pretty [@media(max-height:700px)]:sr-only">{line.note}</p>
      )}
    </div>
  );
}

/** The visual content of a token card. Pure display; gestures live in SwipeCard. */
export function CardFace({ card, isTop }: { card: FeedCard; isTop: boolean }) {
  const money = useMoney();
  const t = useLocalText();
  const currency = useCurrency();
  const price = money(card.priceUsd, { subscript: true });
  // Local currency first; USD underneath when they differ.
  const usd = card.priceUsd === null ? null : formatMoney(card.priceUsd, "USD", { subscript: true });
  const showUsd = currency !== "USD" && usd !== null && usd !== price;
  const reasons = cardReasons(card.safety.reasons, 3);
  const rwa = card.rwa;
  // "SpaceX (Backpack Securities)" → "SpaceX": the issuer has its own chip right underneath.
  const suffix = rwa?.issuerName ? ` (${rwa.issuerName})` : null;
  const name = suffix && card.name.endsWith(suffix) ? card.name.slice(0, -suffix.length) : card.name;
  const { defaultBuyUsd } = useSettings();
  const units = rwa && card.priceUsd ? defaultBuyUsd / card.priceUsd : null;
  // Summary + reasons share whatever height is left: whole lines only, never cut or spilling out.
  // Very short cards give up the chart, then the stat chips (both are in Details) for the read.
  const {
    regionRef,
    summaryRef,
    chartRef,
    chipsRef,
    reasons: fitReasons,
    summaryLines,
    hide,
  } = useCardFit(reasons.length);
  // "Read all": the full 15-second read (and every reason) over the lower card, when it didn't fit.
  const [readAll, setReadAll] = useState(false);

  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      {/* Atmosphere: a soft glow in the safety colour (pure CSS: nothing to download, so the card paints instantly). */}
      <div
        aria-hidden
        className={cn("pointer-events-none absolute inset-0", LEVEL_GLOW[card.safety.level])}
      />
      <div
        aria-hidden
        className="via-card/70 to-card pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent"
      />

      <div className="relative flex h-full flex-col gap-3 p-4 sm:p-5 [@media(max-height:720px)]:gap-2">
        {/* Identity + safety */}
        <div className="flex items-start gap-3">
          <TokenAvatar
            src={card.imageUrl}
            symbol={card.symbol}
            size={60}
            className={cn("ring-offset-card ring-2 ring-offset-2", LEVEL_RING[card.safety.level])}
          />
          <div className="min-w-0 flex-1 pt-0.5">
            <div className="flex min-w-0 items-center gap-1.5">
              <h2
                className={cn(
                  "line-clamp-2 leading-[1.1] font-extrabold tracking-tight text-balance break-words",
                  nameSize(name),
                )}
                title={card.name}
              >
                {name}
              </h2>
              {card.gtVerified && <VerifiedBadge />}
            </div>
            {rwa ? (
              <>
                <p className="text-muted-foreground truncate text-sm">
                  <span className="text-foreground/90 font-semibold">{card.symbol}</span>
                </p>
                <RwaIdentity card={card} />
              </>
            ) : (
              <p className="text-muted-foreground truncate text-sm">
                <span className="text-foreground/90 font-semibold">${card.symbol}</span>
                {card.dex ? <span> · {card.dex}</span> : null}
              </p>
            )}
          </div>
          <SafetyGauge
            level={card.safety.level}
            score={card.safety.score}
            size={58}
            kind={card.safety.kind}
          />
        </div>

        {/* Price: fixed-height block (server renders USD, the browser may switch currency). Never truncated. */}
        <div className="flex h-[52px] items-center justify-between gap-2">
          <div className="min-w-0">
            <p
              className={cn(
                "font-mono leading-none font-bold tracking-tight whitespace-nowrap tabular-nums",
                priceSize(price),
              )}
              aria-label="Price"
            >
              {price}
            </p>
            <p className="text-muted-foreground mt-1 h-4 font-mono text-xs leading-4 whitespace-nowrap tabular-nums">
              {showUsd ? <span aria-label="Price in US dollars">≈ {usd}</span> : null}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <ChangePill label="1h" pct={card.change1hPct} />
            <ChangePill label="24h" pct={card.change24hPct} />
          </div>
        </div>

        {rwa && buyBlock(rwa) ? <ViewOnlyLine card={card} /> : rwa && <MarketHours card={card} />}

        {/* Short phone screens: the chart moves to Details so the 15-second read stays whole. */}
        <div
          className="[@media(max-height:700px)]:hidden"
          hidden={hide >= 1}
          ref={chartRef}
        >
          {rwa ? (
            <StaticSparkline points={card.sparkline7d} height={48} />
          ) : (
            <Sparkline mint={card.mint} pool={card.poolAddress} enabled={isTop} height={64} />
          )}
        </div>

        {rwa ? (
          <dl
            className="grid grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.45fr)] gap-1.5"
            hidden={hide >= 2}
            ref={chipsRef}
          >
            <Chip
              icon={Droplets}
              label="Sol liq"
              value={rwa.via === "rfq" ? "RFQ" : money(card.liquidityUsd, { compact: true })}
            />
            <Chip icon={Activity} label="Vol" value={money(card.volume24hUsd, { compact: true })} />
            <Chip icon={Scale} label="vs avg" value={trackingText(rwa.trackingPct)} />
            {/* Fractional framing: what the default buy gets you. */}
            <Chip
              icon={Landmark}
              label={`${money(defaultBuyUsd, { whole: true, compact: true })} buys`}
              value={units === null ? "?" : `${formatUnits(units)} ${card.symbol}`}
            />
          </dl>
        ) : (
          <dl
            className="grid grid-cols-4 gap-1.5"
            hidden={hide >= 2}
            ref={chipsRef}
          >
            <Chip icon={Droplets} label="Liq" value={money(card.liquidityUsd, { compact: true })} />
            <Chip icon={Activity} label="Vol" value={money(card.volume24hUsd, { compact: true })} />
            <Chip
              icon={Users}
              label="Holders"
              value={card.holders === null ? "?" : formatCountCompact(card.holders)}
            />
            <Chip
              icon={Clock}
              label="Age"
              value={card.ageHours === null ? "?" : formatAgeHours(card.ageHours, true)}
            />
          </dl>
        )}

        <div ref={regionRef} className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
          <div ref={summaryRef} className="shrink-0">
            <SummaryReader
              text={t(card.summary)}
              active={isTop}
              source={card.summarySource}
              maxLines={summaryLines}
              onMore={() => setReadAll(true)}
            />
          </div>

          {/* Every reason is rendered (measured by useCardFit); those that don't fit are hidden. */}
          <ul
            className="space-y-1"
            aria-label={rwa ? "Top quality reasons" : "Top safety reasons"}
            hidden={fitReasons === 0}
          >
            {/* The first reason is kept first: it is the risk the summary names. */}
            {reasons.map((r, i) => {
              const tone = TONE[r.tone];
              return (
                <li
                  key={r.text}
                  data-reason
                  hidden={i >= fitReasons}
                  className="flex items-start gap-2 text-[13px] leading-5 text-pretty"
                >
                  <tone.Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", tone.className)} />
                  <span>
                    <span className="sr-only">{tone.sr} </span>
                    {t(r.text)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Tokenized assets: always say what they are, inside the card (never behind the buttons). */}
        {rwa && (
          <p className="text-muted-foreground shrink-0 text-center text-[11px] leading-snug text-balance [@media(max-height:700px)]:hidden">
            {tokenFootnote({
              assetClass: card.assetClass ?? "other",
              issuerName: rwa.issuerName,
              underlyingName: rwa.underlyingName,
            })}
          </p>
        )}
        <CoinGeckoAttribution className="shrink-0 self-center [@media(max-height:700px)]:hidden" />
      </div>
      {readAll && (
        <ReadAll
          title={card.summarySource === "ai" ? "AI summary" : "15-second read"}
          text={t(card.summary)}
          reasons={reasons.map((r) => ({ ...r, text: t(r.text) }))}
          onClose={() => setReadAll(false)}
        />
      )}
    </div>
  );
}

/**
 * The full 15-second read and every reason, over the lower part of the card. Pointer events stop
 * here (native listener), so reading or scrolling it never swipes the card.
 */
function ReadAll({
  title,
  text,
  reasons,
  onClose,
}: {
  title: string;
  text: string;
  reasons: { text: string; tone: ReasonTone }[];
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const stop = (e: Event) => e.stopPropagation();
    el.addEventListener("pointerdown", stop);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      el.removeEventListener("pointerdown", stop);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [onClose]);
  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={title}
      className="bg-card/97 absolute inset-x-0 top-[96px] bottom-0 z-20 flex flex-col overflow-y-auto overscroll-contain rounded-b-[28px] border-t border-white/10 p-4 backdrop-blur-md sm:p-5"
    >
      <div className="flex items-center justify-between">
        <span className="text-honey text-[11px] font-semibold tracking-wider uppercase">{title}</span>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="focus-visible:ring-ring rounded-full bg-white/10 px-3 py-1 text-xs font-bold outline-none hover:bg-white/15 focus-visible:ring-2"
        >
          Close
        </button>
      </div>
      <p className="mt-2 text-[15px] leading-relaxed text-pretty">{text}</p>
      {reasons.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {reasons.map((r) => {
            const tone = TONE[r.tone];
            return (
              <li key={r.text} className="flex items-start gap-2 text-[13px] leading-5">
                <tone.Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", tone.className)} />
                <span>
                  <span className="sr-only">{tone.sr} </span>
                  {r.text}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <CoinGeckoAttribution className="mt-auto self-center pt-3" />
    </div>
  );
}
