"use client";

import { AlertTriangle, Check, ExternalLink, Info, X } from "lucide-react";
import Link from "next/link";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { SafetyBadge } from "@/components/safety/SafetyBadge";
import { ShareCard } from "@/components/share/ShareCard";
import { useLocalText, useMoney } from "@/lib/client/rates";
import type { FeedCard } from "@/lib/feed/types";
import { formatAgeHours, formatCountCompact } from "@/lib/format";
import { CLASS_LABEL, trackingText } from "@/lib/rwa/display";
import type { ReasonTone } from "@/lib/safety/score";
import { cn } from "@/lib/utils";
import { BUY_REASON } from "@/lib/rwa/buyStatus";
import { buyStatusCell } from "@/lib/rwa/buyUi";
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
      <dt className="text-muted-foreground shrink-0 text-sm">{label}</dt>
      <dd className="min-w-0 text-right font-mono text-sm break-words tabular-nums">{value}</dd>
    </div>
  );
}

/** Market facts for tokenized stocks, ETFs, commodities and pre-IPO tokens. */
function RwaMarket({ card }: { card: FeedCard }) {
  const money = useMoney();
  const rwa = card.rwa!;
  const yesNo = (v: boolean | null) => (v === null ? "?" : v ? "yes" : "no");
  const route =
    rwa.tradable === "market_closed"
      ? "US market hours only"
      : rwa.tradable === false
        ? "No route right now"
        : rwa.via === "rfq"
          ? "Market makers (RFQ)"
          : rwa.via === "pool"
            ? "Public pools"
            : "Checking…";
  return (
    <section aria-labelledby="market">
      <h3 id="market" className="mb-1 text-sm font-semibold">
        Market
      </h3>
      <dl>
        <Row label="Tracks" value={`${rwa.underlyingName} (${rwa.underlying})`} />
        <Row label="Type" value={CLASS_LABEL[card.assetClass ?? "other"]} />
        <Row
          label="Buyable on Solana"
          value={`${buyStatusCell(rwa.buyStatus).text === "✓" ? "Yes" : buyStatusCell(rwa.buyStatus).text} · ${BUY_REASON[rwa.buyReason]}`}
        />
        {rwa.payWith.length > 0 && <Row label="Pay with" value={rwa.payWith.join(" or ")} />}
        <Row label="Issuer" value={rwa.issuerName ?? "unknown"} />
        <Row label="Price" value={money(card.priceUsd)} />
        <Row label="Market average" value={money(rwa.referencePriceUsd)} />
        <Row label="vs market average" value={trackingText(rwa.trackingPct)} />
        <Row label="Solana liquidity" value={money(card.liquidityUsd, { compact: true })} />
        <Row label="24h volume" value={money(card.volume24hUsd, { compact: true })} />
        <Row label="Market cap" value={money(card.marketCapUsd, { compact: true })} />
        <Row label="Holders" value={card.holders === null ? "unknown" : formatCountCompact(card.holders)} />
        <Row label="Jupiter route" value={route} />
        <Row
          label="Issuer can mint / freeze"
          value={`${yesNo(rwa.mintAuthority)} / ${yesNo(rwa.freezeAuthority)}`}
        />
      </dl>
      <p className="text-muted-foreground mt-2 text-xs">
        &quot;Market average&quot; is CoinGecko&apos;s average across tokenized versions, not the exchange
        price of the underlying. Tokenized stocks may not be available in your country (e.g. not for US
        persons).
      </p>
    </section>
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
          <p className="leading-snug font-semibold text-balance break-words" title={card.name}>
            {card.name}
          </p>
          <p className="text-muted-foreground text-sm break-words">
            {card.rwa ? card.symbol : `$${card.symbol}`}
          </p>
        </div>
        <SafetyBadge level={card.safety.level} score={card.safety.score} size="sm" kind={card.safety.kind} />
      </div>

      {/* Blinks share the meme buy flow; tokenized assets aren't shareable as Blinks yet. */}
      {!card.rwa && <ShareCard card={card} />}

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
                <span className="min-w-0 break-words">{text(r.text)}</span>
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

      {card.rwa ? (
        <RwaMarket card={card} />
      ) : (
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
            <Row
              label="Pool age"
              value={card.ageHours === null ? "unknown" : formatAgeHours(card.ageHours)}
            />
            <Row
              label="Holders"
              value={card.holders === null ? "unknown" : formatCountCompact(card.holders)}
            />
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
      )}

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
        {card.poolAddress && (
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
        )}
      </section>

      <div className="flex items-center justify-between">
        <Link
          href={card.rwa ? `/asset/${card.rwa.assetId}` : `/token/${card.mint}?pool=${card.poolAddress}`}
          className="text-sol-teal text-sm font-medium hover:underline"
        >
          Full breakdown & chart →
        </Link>
        <CoinGeckoAttribution />
      </div>
    </div>
  );
}
