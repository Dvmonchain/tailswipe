"use client";

import { AssetTitle } from "@/components/ui/AssetTitle";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, Check, ExternalLink, Info, Link2, Star, X, Zap } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiTag } from "@/components/api/ApiTag";
import { AppShell } from "@/components/shell/AppShell";
import { BuySheet } from "@/components/buy/BuySheet";
import { PriceChart } from "@/components/chart/PriceChart";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { SafetyBadge } from "@/components/safety/SafetyBadge";
import { copyBlink } from "@/components/share/ShareCard";
import { ShareMenu } from "@/components/share/ShareMenu";
import { Button } from "@/components/ui/button";
import { useAiSummaries } from "@/lib/client/aiSummaries";
import { fetchJson } from "@/lib/client/api";
import { track } from "@/lib/client/track";
import { useLocalText, useMoney } from "@/lib/client/rates";
import { useSettings } from "@/lib/client/settings";
import { toggleWatch, useWatchlist } from "@/lib/client/watchlist";
import type { FeedCard } from "@/lib/feed/types";
import { formatAgeHours, formatCountCompact } from "@/lib/format";
import type { ReasonTone } from "@/lib/safety/score";
import { isSolanaAddress } from "@/lib/solana/address";
import { solscanAccount } from "@/lib/swap/constants";
import type { TokenDetail, TopHolder } from "@/lib/token/types";
import { cn } from "@/lib/utils";
import { TokenAvatar } from "./TokenAvatar";

const TONE: Record<ReasonTone, { Icon: typeof Check; className: string }> = {
  good: { Icon: Check, className: "text-safe" },
  info: { Icon: Info, className: "text-muted-foreground" },
  warn: { Icon: AlertTriangle, className: "text-warn" },
  bad: { Icon: X, className: "text-danger" },
};

const FLAG_COPY: Record<string, string> = {
  HONEYPOT: "Flagged as a honeypot: you may not be able to sell.",
  FREEZE_AUTHORITY: "The creator can freeze your tokens.",
  MINT_AUTHORITY: "The creator can mint unlimited new tokens.",
  LOW_LIQUIDITY: "Very little liquidity: big price swings and hard to exit.",
  NO_SELLS: "Many buys but zero sells: a common honeypot pattern.",
};

/** Save to the watchlist (shared with Swipe and Analyst). */
function TokenStar({ card }: { card: FeedCard }) {
  const saved = useWatchlist().some((w) => w.mint === card.mint);
  return (
    <Button
      variant="outline"
      size="icon"
      aria-pressed={saved}
      aria-label={saved ? `Remove ${card.symbol} from watchlist` : `Save ${card.symbol} to watchlist`}
      onClick={() => {
        const now = toggleWatch(card);
        toast(
          now ? `Saved $${card.symbol} to your watchlist` : `Removed $${card.symbol} from your watchlist`,
        );
      }}
    >
      <Star className={cn(saved && "fill-honey text-honey")} aria-hidden />
    </Button>
  );
}

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

export function TokenScreen({
  initialDetail = null,
  fetchedAt = 0,
}: {
  /** Server-rendered data for the first paint (D30); the browser refreshes it from there. */
  initialDetail?: TokenDetail | null;
  fetchedAt?: number;
}) {
  const { mint } = useParams<{ mint: string }>();
  const pool = useSearchParams().get("pool");
  const valid = isSolanaAddress(mint) && (!pool || isSolanaAddress(pool));
  useEffect(() => track("token_page"), [mint]);
  const q = useQuery({
    queryKey: ["token", mint, pool],
    queryFn: () => fetchJson<TokenDetail>(`/api/token/${mint}${pool ? `?pool=${pool}` : ""}`),
    enabled: valid,
    refetchInterval: 60_000,
    staleTime: 30_000,
    ...(initialDetail && { initialData: initialDetail, initialDataUpdatedAt: fetchedAt }),
  });

  return (
    <AppShell>
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pt-4 lg:max-w-6xl lg:px-6 2xl:max-w-[1400px]">
        <Link
          href="/swipe"
          className="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1 text-sm"
        >
          <ArrowLeft className="size-4" aria-hidden /> Back to swiping
        </Link>

        <main className="flex-1 pb-8">
          {!valid ? (
            <p className="border-border text-muted-foreground rounded-2xl border p-6 text-center">
              That isn&apos;t a valid token address.
            </p>
          ) : q.isPending ? (
            <TokenScreenSkeleton />
          ) : q.isError ? (
            <div className="border-border space-y-3 rounded-2xl border p-6 text-center">
              <p className="text-muted-foreground">{q.error.message}</p>
              <Button variant="outline" onClick={() => void q.refetch()}>
                Try again
              </Button>
            </div>
          ) : (
            <TokenBody detail={q.data} />
          )}
        </main>

        <footer className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 py-4 text-[11px]">
          <span>Not financial advice. Long-tail tokens are high risk.</span>
          <CoinGeckoAttribution />
        </footer>
      </div>
    </AppShell>
  );
}

export function TokenScreenSkeleton() {
  return (
    <div className="space-y-4" aria-busy>
      <div className="bg-muted/60 h-16 animate-pulse rounded-2xl" />
      <div className="bg-muted/60 h-[240px] animate-pulse rounded-2xl" />
      <div className="bg-muted/60 h-48 animate-pulse rounded-2xl" />
    </div>
  );
}

function Section({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn("bg-card min-w-0 space-y-3 rounded-[28px] p-5 ring-1 ring-white/[0.06]", className)}
      aria-label={title}
    >
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

function TokenBody({ detail }: { detail: TokenDetail }) {
  const [card] = useAiSummaries([detail.card]);
  const c = card!;
  const money = useMoney();
  const text = useLocalText();
  const { defaultBuyUsd } = useSettings();
  const [buyOpen, setBuyOpen] = useState(false);
  const [buyKey, setBuyKey] = useState(0);

  return (
    // Phones/tablets: one column, safety right after the summary (max-lg:order-*).
    // Desktop: market data on the left, safety and details on the right, centred next to the
    // sidebar (same layout as the tokenized-asset page). The column wrappers are `contents`
    // below lg so their sections join one flex column and can be ordered.
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)] lg:items-start lg:gap-6 xl:gap-8">
      <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-4">
        <div className="flex items-center gap-3 max-lg:order-1">
          <TokenAvatar src={c.imageUrl} symbol={c.symbol} size={52} />
          <div className="min-w-0 flex-1">
            <AssetTitle
              as="h1"
              size="hero"
              name={c.name}
              className="leading-tight font-black tracking-tight"
            />
            <p className="text-muted-foreground text-sm [overflow-wrap:anywhere]">
              ${c.symbol} · {c.dex ?? "Solana"} {c.quoteSymbol ? `· ${c.symbol}/${c.quoteSymbol}` : ""}
            </p>
          </div>
          <SafetyBadge level={c.safety.level} score={c.safety.score} />
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 max-lg:order-2">
          <div>
            <p className="font-mono text-3xl font-semibold tabular-nums">{money(c.priceUsd)}</p>
            <p className="text-muted-foreground text-sm">
              <span className={cn((c.change24hPct ?? 0) >= 0 ? "text-safe" : "text-danger")}>
                {c.change24hPct === null
                  ? "—"
                  : `${c.change24hPct >= 0 ? "+" : ""}${c.change24hPct.toFixed(1)}%`}
              </span>{" "}
              today
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <TokenStar card={c} />
            <ShareMenu card={c} variant="icon" />
            {c.safety.level !== "red" && (
              <Button
                variant="outline"
                size="icon"
                onClick={() => void copyBlink(c)}
                aria-label="Copy Blink link"
              >
                <Link2 aria-hidden />
              </Button>
            )}
            <Button
              onClick={() => {
                setBuyKey((k) => k + 1);
                setBuyOpen(true);
              }}
              className="bg-honey text-honey-foreground hover:bg-honey rounded-full font-bold hover:brightness-110"
            >
              <Zap aria-hidden /> Buy {money(defaultBuyUsd, { whole: true })}
            </Button>
          </div>
        </div>

        <Section title="Price" className="max-lg:order-3">
          <PriceChart mint={c.mint} pool={c.poolAddress} />
          <ApiTag section="detail.chart" />
        </Section>

        <Section title={c.summarySource === "ai" ? "AI summary" : "Quick summary"} className="max-lg:order-4">
          <p className="text-sm leading-relaxed">{text(c.summary)}</p>
        </Section>

        <div className="grid grid-cols-1 gap-4 max-lg:order-6 md:grid-cols-2">
          <Section title="Market">
            <dl className="space-y-1.5 text-sm">
              <Stat label="Liquidity" value={money(c.liquidityUsd, { compact: true })} />
              <Stat
                label="Locked liquidity"
                value={
                  detail.lockedLiquidityPct === null ? "unknown" : `${detail.lockedLiquidityPct.toFixed(0)}%`
                }
              />
              <Stat label="24h volume" value={money(c.volume24hUsd, { compact: true })} />
              <Stat label="Market cap" value={money(c.marketCapUsd, { compact: true })} />
              <Stat label="FDV" value={money(c.fdvUsd, { compact: true })} />
              <Stat label="Pool age" value={c.ageHours === null ? "unknown" : formatAgeHours(c.ageHours)} />
              <Stat
                label="24h trades"
                value={
                  c.buys24h === null
                    ? "unknown"
                    : `${formatCountCompact(c.buys24h)} buys / ${formatCountCompact(c.sells24h ?? 0)} sells`
                }
              />
            </dl>
            <ApiTag section="detail.stats" />
          </Section>
          <Section title="Holders">
            <Distribution detail={detail} />
            <TopHolders mint={c.mint} />
            <ApiTag section="detail.holders" />
          </Section>
        </div>
      </div>
      <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-4">
        <Section title="Safety breakdown" className="max-lg:order-5">
          <SafetyBreakdown detail={detail} />
          <ApiTag section="detail.safety" />
        </Section>

        {(detail.description || detail.websites.length > 0 || detail.twitter || detail.telegram) && (
          <Section title="About" className="max-lg:order-7">
            {detail.description && <p className="text-muted-foreground text-sm">{detail.description}</p>}
            <p className="text-muted-foreground text-xs">
              Written by the token&apos;s creators; not verified by Tailswipe.
            </p>
            <div className="flex flex-wrap gap-2 text-sm">
              {detail.websites.map((w) => (
                <ExtLink key={w} href={w}>
                  {new URL(w).hostname}
                </ExtLink>
              ))}
              {detail.twitter && (
                <ExtLink href={`https://x.com/${detail.twitter}`}>@{detail.twitter}</ExtLink>
              )}
              {detail.telegram && <ExtLink href={`https://t.me/${detail.telegram}`}>Telegram</ExtLink>}
            </div>
          </Section>
        )}

        <Section title="Addresses" className="max-lg:order-8">
          <div className="space-y-1 text-sm">
            <ExtLink href={`https://solscan.io/token/${c.mint}`} block>
              <span>Token mint</span> <span className="font-mono">{short(c.mint)}</span>
            </ExtLink>
            <ExtLink href={`https://www.geckoterminal.com/solana/pools/${c.poolAddress}`} block>
              <span>Pool on GeckoTerminal</span> <span className="font-mono">{short(c.poolAddress)}</span>
            </ExtLink>
          </div>
        </Section>
      </div>

      <BuySheet key={buyKey} card={c} open={buyOpen} onOpenChange={setBuyOpen} />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-mono tabular-nums">{value}</dd>
    </div>
  );
}

function ExtLink({ href, children, block }: { href: string; children: React.ReactNode; block?: boolean }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className={cn(
        "text-muted-foreground hover:text-foreground",
        block
          ? "flex items-center justify-between gap-2"
          : "border-border inline-flex items-center gap-1 rounded-full border px-2.5 py-1",
      )}
    >
      {children}
      <ExternalLink className="size-3.5 shrink-0" aria-hidden />
    </a>
  );
}

const CONFIDENCE_COPY = {
  high: "High confidence: CoinGecko had data for every factor.",
  medium: "Medium confidence: a few data points were unavailable.",
  low: "Low confidence: important data was missing, so the score is capped at 69.",
} as const;

function SafetyBreakdown({ detail }: { detail: TokenDetail }) {
  const text = useLocalText();
  const { card, safety } = detail;
  return (
    <div className="space-y-4">
      {safety.flags.length > 0 && (
        <ul className="bg-danger/10 text-danger space-y-1 rounded-xl p-3 text-sm">
          {safety.flags.map((f) => (
            <li key={f} className="flex gap-2">
              <X className="mt-0.5 size-4 shrink-0" aria-hidden /> {FLAG_COPY[f] ?? f}
            </li>
          ))}
          <li className="text-xs opacity-80">Any hard red flag forces High risk and caps the score at 30.</li>
        </ul>
      )}
      <ul className="space-y-2.5">
        {safety.factors.map((f) => (
          <li key={f.key} className="space-y-1">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span>{f.label}</span>
              <span className="shrink-0 font-mono text-xs tabular-nums">
                {f.score === null ? "no data" : `${Math.round(f.score)}/100`}
              </span>
            </div>
            <div className="bg-muted h-1.5 overflow-hidden rounded-full" aria-hidden>
              <div
                className={cn(
                  "h-full rounded-full",
                  f.score === null
                    ? "bg-transparent"
                    : f.score >= 70
                      ? "bg-safe"
                      : f.score >= 45
                        ? "bg-warn"
                        : "bg-danger",
                )}
                style={{ width: `${f.score ?? 0}%` }}
              />
            </div>
            <p className="text-muted-foreground text-xs">
              {text(f.value)} · weight {Math.round(f.weight * 100)}%
            </p>
          </li>
        ))}
      </ul>
      <ul className="space-y-1.5">
        {safety.reasons.map((r) => {
          const t = TONE[r.tone];
          return (
            <li key={r.text} className="flex items-start gap-2 text-sm">
              <t.Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", t.className)} />
              {text(r.text)}
            </li>
          );
        })}
      </ul>
      <p className="text-muted-foreground text-xs">
        {CONFIDENCE_COPY[card.safety.confidence]} Score {card.safety.score}/100 · green ≥ 70, yellow ≥ 45.{" "}
        <Link href="/how-it-works#safety" className="underline underline-offset-2">
          How we score
        </Link>
      </p>
    </div>
  );
}

function Distribution({ detail }: { detail: TokenDetail }) {
  const d = detail.distribution;
  if (!d) return <p className="text-muted-foreground text-sm">Holder distribution unavailable.</p>;
  const parts = [
    { label: "Top 10", v: d.top10, cls: "bg-danger" },
    { label: "11–20", v: d.top11to20, cls: "bg-warn" },
    { label: "21–40", v: d.top21to40, cls: "bg-sol-purple" },
    { label: "Everyone else", v: d.rest, cls: "bg-safe" },
  ].filter((p) => p.v !== null) as { label: string; v: number; cls: string }[];
  return (
    <div className="space-y-2">
      <p className="text-sm">
        {detail.card.holders === null ? "Unknown" : formatCountCompact(detail.card.holders)} holders
        {detail.developerHoldingPct !== null && (
          <span className="text-muted-foreground">
            {" "}
            · creator holds {detail.developerHoldingPct.toFixed(1)}%
          </span>
        )}
      </p>
      <div className="flex h-2.5 overflow-hidden rounded-full" role="img" aria-label="Holder distribution">
        {parts.map((p) => (
          <div key={p.label} className={p.cls} style={{ width: `${p.v}%` }} />
        ))}
      </div>
      <ul className="text-muted-foreground grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-1.5">
            <span className={cn("size-2 rounded-full", p.cls)} aria-hidden /> {p.label} {p.v.toFixed(1)}%
          </li>
        ))}
      </ul>
    </div>
  );
}

function TopHolders({ mint }: { mint: string }) {
  const [open, setOpen] = useState(false);
  const q = useQuery({
    queryKey: ["holders", mint],
    queryFn: () => fetchJson<{ holders: TopHolder[] }>(`/api/token/${mint}/holders`),
    enabled: open,
    staleTime: 5 * 60_000,
  });
  if (!open) {
    return (
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        Show top 20 holders
      </Button>
    );
  }
  if (q.isPending) return <div className="bg-muted/60 h-32 animate-pulse rounded-xl" />;
  if (q.isError) return <p className="text-muted-foreground text-sm">Top holders unavailable.</p>;
  return (
    <ol className="max-h-72 space-y-1 overflow-y-auto text-sm">
      {q.data.holders.map((h) => (
        <li key={h.address} className="flex items-center justify-between gap-2">
          <a
            href={solscanAccount(h.address)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground hover:text-foreground truncate font-mono text-xs"
          >
            #{h.rank} {short(h.address)}
            {h.label && <span className="bg-muted ml-1 rounded px-1 font-sans">{h.label}</span>}
          </a>
          <span className="font-mono text-xs tabular-nums">
            {h.pct === null ? "—" : `${h.pct.toFixed(2)}%`}
          </span>
        </li>
      ))}
    </ol>
  );
}
