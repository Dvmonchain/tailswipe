"use client";

import { AlertTriangle, Check, Info, Sparkles, X } from "lucide-react";
import { Sparkline } from "@/components/chart/Sparkline";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { SafetyBadge } from "@/components/safety/SafetyBadge";
import { TokenAvatar } from "@/components/token/TokenAvatar";
import { useLocalText, useMoney } from "@/lib/client/rates";
import type { FeedCard } from "@/lib/feed/types";
import { formatAgeHours, formatCountCompact } from "@/lib/format";
import type { ReasonTone } from "@/lib/safety/score";
import { cn } from "@/lib/utils";

const TONE: Record<ReasonTone, { Icon: typeof Check; className: string; sr: string }> = {
  good: { Icon: Check, className: "text-safe", sr: "Good:" },
  info: { Icon: Info, className: "text-muted-foreground", sr: "Info:" },
  warn: { Icon: AlertTriangle, className: "text-warn", sr: "Warning:" },
  bad: { Icon: X, className: "text-danger", sr: "Risk:" },
};

export function ChangePill({ label, pct }: { label: string; pct: number | null }) {
  if (pct === null) {
    return (
      <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">{label} —</span>
    );
  }
  const up = pct >= 0;
  const txt = `${up ? "+" : ""}${Math.abs(pct) >= 1000 ? Math.round(pct).toLocaleString("en-US") : pct.toFixed(1)}%`;
  return (
    <span
      className={cn(
        "rounded-md px-1.5 py-0.5 font-mono text-xs tabular-nums",
        up ? "bg-safe/12 text-safe" : "bg-danger/12 text-danger",
      )}
    >
      <span className="text-muted-foreground">{label} </span>
      {txt}
    </span>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="truncate font-mono text-sm tabular-nums">{value}</dd>
    </div>
  );
}

/** The visual content of a token card. Pure display; gestures live in SwipeCard. */
/** Long prices (tiny tokens, e.g. "$0.00005451") get a smaller font so they stay on one line. */
function priceSize(text: string) {
  if (text.length <= 8) return "text-3xl";
  if (text.length <= 11) return "text-2xl";
  return "text-xl";
}

export function CardFace({ card, isTop }: { card: FeedCard; isTop: boolean }) {
  const money = useMoney();
  const t = useLocalText();
  const price = money(card.priceUsd);
  const reasons = card.safety.reasons.slice(0, 3);

  return (
    <div className="flex h-full flex-col gap-3 p-4 sm:p-5 [@media(max-height:700px)]:gap-2">
      {/* Header */}
      <div className="flex items-start gap-3">
        <TokenAvatar src={card.imageUrl} symbol={card.symbol} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg leading-tight font-semibold">{card.name}</h2>
          <p className="truncate text-sm text-muted-foreground">
            ${card.symbol}
            {card.dex ? <span> · {card.dex}</span> : null}
            {card.gtVerified ? <span className="text-safe"> · verified</span> : null}
          </p>
        </div>
        <SafetyBadge level={card.safety.level} score={card.safety.score} />
      </div>

      {/* Price */}
      {/* One fixed-height line: the server renders USD and the browser may switch to a
          local currency, so the row must not change height (layout shift). */}
      <div className="flex h-9 items-end justify-between gap-2">
        <p
          className={cn("min-w-0 truncate font-mono leading-9 font-semibold tracking-tight tabular-nums", priceSize(price))}
          aria-label="Price"
        >
          {price}
        </p>
        <div className="flex shrink-0 gap-1.5">
          <ChangePill label="1h" pct={card.change1hPct} />
          <ChangePill label="24h" pct={card.change24hPct} />
        </div>
      </div>

      <Sparkline mint={card.mint} pool={card.poolAddress} enabled={isTop} />

      {/* Safety reasons */}
      <ul className="space-y-1.5" aria-label="Top safety reasons">
        {reasons.map((r) => {
          const tone = TONE[r.tone];
          return (
            <li key={r.text} className="flex items-start gap-2 text-sm leading-snug">
              <tone.Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", tone.className)} />
              <span>
                <span className="sr-only">{tone.sr} </span>
                {t(r.text)}
              </span>
            </li>
          );
        })}
      </ul>

      {/* Summary */}
      <div className="rounded-xl bg-muted/50 p-3">
        <p className="mb-1 flex items-center gap-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
          <Sparkles aria-hidden className="size-3" />
          {card.summarySource === "ai" ? "AI summary" : "Quick summary"}
        </p>
        <p className="text-sm leading-relaxed">{t(card.summary)}</p>
      </div>

      {/* Stats */}
      <dl className="grid grid-cols-3 gap-x-3 gap-y-2 pt-1 [@media(max-height:760px)]:hidden">
        <Stat label="Liquidity" value={money(card.liquidityUsd, { compact: true })} />
        <Stat label="24h vol" value={money(card.volume24hUsd, { compact: true })} />
        <Stat label="Age" value={card.ageHours === null ? "unknown" : formatAgeHours(card.ageHours)} />
        <Stat label="Holders" value={card.holders === null ? "unknown" : formatCountCompact(card.holders)} />
        <Stat label="Mkt cap" value={money(card.marketCapUsd ?? card.fdvUsd, { compact: true })} />
        <Stat label="Pair" value={card.quoteSymbol ? `${card.symbol}/${card.quoteSymbol}` : "—"} />
      </dl>

      <CoinGeckoAttribution className="mt-auto self-center" />
    </div>
  );
}
