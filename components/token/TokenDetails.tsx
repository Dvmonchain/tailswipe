"use client";

import { AlertTriangle, Check, ExternalLink, Info, X } from "lucide-react";
import Link from "next/link";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { SafetyBadge } from "@/components/safety/SafetyBadge";
import { ShareCard } from "@/components/share/ShareCard";
import { useLocalText, useMoney } from "@/lib/client/rates";
import type { FeedCard } from "@/lib/feed/types";
import { formatAgeHours, formatCountCompact } from "@/lib/format";
import type { ReasonTone } from "@/lib/safety/score";
import { cn } from "@/lib/utils";
import { TokenAvatar } from "./TokenAvatar";

const TONE: Record<ReasonTone, { Icon: typeof Check; className: string }> = {
  good: { Icon: Check, className: "text-safe" },
  info: { Icon: Info, className: "text-muted-foreground" },
  warn: { Icon: AlertTriangle, className: "text-warn" },
  bad: { Icon: X, className: "text-danger" },
};

const CONFIDENCE_COPY = {
  high: "High confidence: CoinGecko had data for every factor.",
  medium: "Medium confidence: a few data points were unavailable.",
  low: "Low confidence: important data was missing, so the score is capped.",
} as const;

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-border/60 flex items-baseline justify-between gap-4 border-b py-2 last:border-0">
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="text-right font-mono text-sm tabular-nums">{value}</dd>
    </div>
  );
}

/** Details for a card: used in the mobile sheet and the desktop side panel. */
export function TokenDetails({ card }: { card: FeedCard }) {
  const money = useMoney();
  const text = useLocalText();
  const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <TokenAvatar src={card.imageUrl} symbol={card.symbol} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{card.name}</p>
          <p className="text-muted-foreground truncate text-sm">${card.symbol}</p>
        </div>
        <SafetyBadge level={card.safety.level} score={card.safety.score} size="sm" />
      </div>

      <ShareCard card={card} />

      <section aria-labelledby="why-score">
        <h3 id="why-score" className="mb-2 text-sm font-semibold">
          Why this score
        </h3>
        <ul className="space-y-2">
          {card.safety.reasons.map((r) => {
            const t = TONE[r.tone];
            return (
              <li key={r.text} className="flex items-start gap-2 text-sm">
                <t.Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", t.className)} />
                {text(r.text)}
              </li>
            );
          })}
        </ul>
        <p className="text-muted-foreground mt-2 text-xs">{CONFIDENCE_COPY[card.safety.confidence]}</p>
        {card.safety.flags.length > 0 && (
          <p className="bg-danger/10 text-danger mt-2 rounded-lg p-2 text-xs">
            Hard red flag{card.safety.flags.length > 1 ? "s" : ""}:{" "}
            {card.safety.flags.join(", ").toLowerCase().replaceAll("_", " ")}
          </p>
        )}
      </section>

      <section aria-labelledby="market">
        <h3 id="market" className="mb-1 text-sm font-semibold">
          Market
        </h3>
        <dl>
          <Row label="Price" value={money(card.priceUsd)} />
          <Row label="Liquidity" value={money(card.liquidityUsd, { compact: true })} />
          <Row label="24h volume" value={money(card.volume24hUsd, { compact: true })} />
          <Row label="Market cap" value={money(card.marketCapUsd, { compact: true })} />
          <Row label="FDV" value={money(card.fdvUsd, { compact: true })} />
          <Row label="Pool age" value={card.ageHours === null ? "unknown" : formatAgeHours(card.ageHours)} />
          <Row label="Holders" value={card.holders === null ? "unknown" : formatCountCompact(card.holders)} />
          <Row
            label="Top 10 hold"
            value={card.top10Pct === null ? "unknown" : `${card.top10Pct.toFixed(1)}%`}
          />
          <Row
            label="24h trades"
            value={
              card.buys24h === null
                ? "unknown"
                : `${formatCountCompact(card.buys24h)} buys / ${formatCountCompact(card.sells24h ?? 0)} sells`
            }
          />
          <Row label="DEX" value={card.dex ?? "unknown"} />
        </dl>
      </section>

      <section aria-labelledby="addresses" className="space-y-1 text-sm">
        <h3 id="addresses" className="mb-1 font-semibold">
          Addresses
        </h3>
        <a
          className="text-muted-foreground hover:text-foreground flex items-center justify-between gap-2"
          href={`https://solscan.io/token/${card.mint}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span>Token mint</span>
          <span className="flex items-center gap-1 font-mono">
            {short(card.mint)} <ExternalLink aria-hidden className="size-3.5" />
          </span>
        </a>
        <a
          className="text-muted-foreground hover:text-foreground flex items-center justify-between gap-2"
          href={`https://www.geckoterminal.com/solana/pools/${card.poolAddress}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span>Pool</span>
          <span className="flex items-center gap-1 font-mono">
            {short(card.poolAddress)} <ExternalLink aria-hidden className="size-3.5" />
          </span>
        </a>
      </section>

      <div className="flex items-center justify-between">
        <Link
          href={`/token/${card.mint}?pool=${card.poolAddress}`}
          className="text-sol-teal text-sm font-medium hover:underline"
        >
          Full breakdown & chart →
        </Link>
        <CoinGeckoAttribution />
      </div>
    </div>
  );
}
