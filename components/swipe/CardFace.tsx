"use client";

import { AlertTriangle, Check, Clock, Droplets, Info, Users, Activity, X } from "lucide-react";
import { Sparkline } from "@/components/chart/Sparkline";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { SafetyGauge } from "@/components/safety/SafetyGauge";
import { TokenAvatar } from "@/components/token/TokenAvatar";
import { useLocalText, useMoney } from "@/lib/client/rates";
import type { FeedCard } from "@/lib/feed/types";
import { formatAgeHours, formatCountCompact } from "@/lib/format";
import type { ReasonTone } from "@/lib/safety/score";
import { cn } from "@/lib/utils";
import { SummaryReader } from "./SummaryReader";

const TONE: Record<ReasonTone, { Icon: typeof Check; className: string; sr: string }> = {
  good: { Icon: Check, className: "text-safe", sr: "Good:" },
  info: { Icon: Info, className: "text-muted-foreground", sr: "Info:" },
  warn: { Icon: AlertTriangle, className: "text-warn", sr: "Warning:" },
  bad: { Icon: X, className: "text-danger", sr: "Risk:" },
};

const LEVEL_GLOW = {
  green: "bg-[radial-gradient(120%_60%_at_15%_0%,color-mix(in_oklch,var(--safe)_22%,transparent),transparent_70%)]",
  yellow: "bg-[radial-gradient(120%_60%_at_15%_0%,color-mix(in_oklch,var(--warn)_22%,transparent),transparent_70%)]",
  red: "bg-[radial-gradient(120%_60%_at_15%_0%,color-mix(in_oklch,var(--danger)_22%,transparent),transparent_70%)]",
} as const;

const LEVEL_RING = {
  green: "ring-safe/70 shadow-[0_0_28px_-4px_var(--safe)]",
  yellow: "ring-warn/70 shadow-[0_0_28px_-4px_var(--warn)]",
  red: "ring-danger/70 shadow-[0_0_28px_-4px_var(--danger)]",
} as const;

export function ChangePill({ label, pct, size = "sm" }: { label: string; pct: number | null; size?: "sm" | "md" }) {
  const cls = size === "md" ? "px-2 py-1 text-[13px]" : "px-1.5 py-0.5 text-xs";
  if (pct === null) {
    return <span className={cn("rounded-lg bg-white/5 font-mono text-muted-foreground", cls)}>{label} —</span>;
  }
  const up = pct >= 0;
  const txt = `${up ? "+" : ""}${Math.abs(pct) >= 1000 ? Math.round(pct).toLocaleString("en-US") : pct.toFixed(1)}%`;
  return (
    <span className={cn("rounded-lg font-mono font-semibold tabular-nums", cls, up ? "bg-safe/12 text-safe" : "bg-danger/12 text-danger")}>
      <span className="font-normal opacity-60">{label} </span>
      {txt}
    </span>
  );
}

function Chip({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-white/[0.04] px-2.5 py-1.5 ring-1 ring-white/[0.06] ring-inset">
      <dt className="flex items-center gap-1 text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
        <Icon className="size-3" aria-hidden />
        {label}
      </dt>
      <dd className="truncate font-mono text-[13px] font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

/** Long prices get a smaller font so they stay on one line (fixed row height: no layout shift). */
function priceSize(text: string) {
  if (text.length <= 9) return "text-[34px]";
  if (text.length <= 12) return "text-[28px]";
  return "text-2xl";
}

/** The visual content of a token card. Pure display; gestures live in SwipeCard. */
export function CardFace({ card, isTop }: { card: FeedCard; isTop: boolean }) {
  const money = useMoney();
  const t = useLocalText();
  const price = money(card.priceUsd, { subscript: true });
  const reasons = card.safety.reasons.filter((r) => r.tone !== "info").slice(0, 2);

  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      {/* Atmosphere: a soft glow in the safety colour (pure CSS: nothing to download, so the card paints instantly). */}
      <div aria-hidden className={cn("pointer-events-none absolute inset-0", LEVEL_GLOW[card.safety.level])} />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-card/70 to-card" />

      <div className="relative flex h-full flex-col gap-3 p-4 sm:p-5 [@media(max-height:720px)]:gap-2">
        {/* Identity + safety */}
        <div className="flex items-start gap-3">
          <TokenAvatar
            src={card.imageUrl}
            symbol={card.symbol}
            size={60}
            className={cn("ring-2 ring-offset-2 ring-offset-card", LEVEL_RING[card.safety.level])}
          />
          <div className="min-w-0 flex-1 pt-0.5">
            <h2 className="truncate text-[26px] leading-tight font-extrabold tracking-tight">{card.name}</h2>
            <p className="truncate text-sm text-muted-foreground">
              <span className="font-semibold text-foreground/90">${card.symbol}</span>
              {card.dex ? <span> · {card.dex}</span> : null}
              {card.gtVerified ? <span className="text-safe"> · verified</span> : null}
            </p>
          </div>
          <SafetyGauge level={card.safety.level} score={card.safety.score} size={58} />
        </div>

        {/* Price: one fixed-height line (server renders USD, the browser may switch currency). */}
        <div className="flex h-10 items-end justify-between gap-2">
          <p className={cn("min-w-0 truncate font-mono leading-10 font-bold tracking-tight tabular-nums", priceSize(price))} aria-label="Price">
            {price}
          </p>
          <div className="flex shrink-0 gap-1.5 pb-1">
            <ChangePill label="1h" pct={card.change1hPct} />
            <ChangePill label="24h" pct={card.change24hPct} />
          </div>
        </div>

        {/* Short phone screens: the chart moves to Details so the 15-second read stays whole. */}
        <div className="[@media(max-height:700px)]:hidden">
          <Sparkline mint={card.mint} pool={card.poolAddress} enabled={isTop} height={64} />
        </div>

        <dl className="grid grid-cols-4 gap-1.5">
          <Chip icon={Droplets} label="Liq" value={money(card.liquidityUsd, { compact: true })} />
          <Chip icon={Activity} label="Vol" value={money(card.volume24hUsd, { compact: true })} />
          <Chip icon={Users} label="Holders" value={card.holders === null ? "?" : formatCountCompact(card.holders)} />
          <Chip icon={Clock} label="Age" value={card.ageHours === null ? "?" : formatAgeHours(card.ageHours, true)} />
        </dl>

        <SummaryReader text={t(card.summary)} active={isTop} source={card.summarySource} />

        {reasons.length > 0 && (
          <ul className="space-y-1 [@media(max-height:740px)]:hidden" aria-label="Top safety reasons">
            {reasons.map((r) => {
              const tone = TONE[r.tone];
              return (
                <li key={r.text} className="flex items-center gap-2 text-[13px] leading-snug">
                  <tone.Icon aria-hidden className={cn("size-4 shrink-0", tone.className)} />
                  <span className="truncate">
                    <span className="sr-only">{tone.sr} </span>
                    {t(r.text)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        <CoinGeckoAttribution className="mt-auto self-center [@media(max-height:700px)]:hidden" />
      </div>
    </div>
  );
}
