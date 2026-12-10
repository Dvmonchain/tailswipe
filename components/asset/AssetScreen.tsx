"use client";

import { AssetTitle } from "@/components/ui/AssetTitle";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Check,
  ExternalLink,
  Info,
  Landmark,
  Star,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiTag } from "@/components/api/ApiTag";
import { AssetChart } from "@/components/chart/AssetChart";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { EligibilityNotice } from "@/components/rwa/EligibilityNotice";
import { SafetyGauge } from "@/components/safety/SafetyGauge";
import { AppShell } from "@/components/shell/AppShell";
import { ChangePill } from "@/components/swipe/CardFace";
import { TokenAvatar } from "@/components/token/TokenAvatar";
import { Button } from "@/components/ui/button";
import type { AssetRow } from "@/lib/assets/types";
import { ApiError, fetchJson } from "@/lib/client/api";
import { useLocalText, useMoney } from "@/lib/client/rates";
import { useSettings } from "@/lib/client/settings";
import { track } from "@/lib/client/track";
import { useMinuteClock } from "@/lib/client/useMinuteClock";
import { toggleWatchRow, useWatchlist } from "@/lib/client/watchlist";
import { formatCountCompact } from "@/lib/format";
import type { AssetDetail, Venue } from "@/lib/rwa/asset";
import { CLASS_LABEL, formatUnits, marketLine, trackingText } from "@/lib/rwa/display";
import type { ReasonTone } from "@/lib/safety/score";
import { underlyingLabel } from "@/lib/summary/rwaTemplate";
import { cn } from "@/lib/utils";
import { buyBlock, tokenFootnote } from "@/lib/rwa/buyUi";

const BuySheet = dynamic(() => import("@/components/buy/BuySheet").then((m) => m.BuySheet), { ssr: false });

const TONE: Record<ReasonTone, { Icon: typeof Check; className: string }> = {
  good: { Icon: Check, className: "text-safe" },
  info: { Icon: Info, className: "text-muted-foreground" },
  warn: { Icon: AlertTriangle, className: "text-warn" },
  bad: { Icon: X, className: "text-danger" },
};

type AssetResponse = AssetDetail | { loading: true };

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl bg-white/[0.04] px-3 py-2 ring-1 ring-white/[0.06] ring-inset">
      <dt className="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">{label}</dt>
      <dd className="font-mono text-sm font-semibold tabular-nums">{value}</dd>
      {hint && <dd className="text-muted-foreground text-[11px]">{hint}</dd>}
    </div>
  );
}

export function AssetScreenSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <div className="bg-muted/60 h-16 animate-pulse rounded-2xl" />
      <div className="bg-muted/60 h-60 animate-pulse rounded-2xl" />
      <div className="bg-muted/60 h-40 animate-pulse rounded-2xl" />
    </div>
  );
}

/** Unified page for one tokenized stock, ETF, commodity or pre-IPO token: /asset/[id]. */
export function AssetScreen({ initial = null }: { initial?: AssetDetail | null }) {
  const { id } = useParams<{ id: string }>();
  useEffect(() => track("asset_page"), [id]);
  const q = useQuery({
    queryKey: ["asset", id],
    queryFn: () => fetchJson<AssetResponse>(`/api/asset/${id}`),
    ...(initial && { initialData: initial as AssetResponse }),
    refetchInterval: (query) => (query.state.data && "loading" in query.state.data ? 4_000 : 60_000),
    retry: 1,
  });

  let body: React.ReactNode;
  if (q.isPending || (q.data && "loading" in q.data)) {
    body = (
      <>
        <p className="text-muted-foreground mb-3 text-sm" role="status">
          Loading tokenized stocks…
        </p>
        <AssetScreenSkeleton />
      </>
    );
  } else if (q.isError) {
    const notFound = q.error instanceof ApiError && q.error.status === 404;
    body = (
      <div className="rounded-2xl border border-dashed p-8 text-center">
        <p className="text-lg font-semibold">{notFound ? "Asset not found" : "Couldn't load this asset"}</p>
        <p className="text-muted-foreground mt-1 text-sm">
          {notFound
            ? "CoinGecko doesn't list a tokenized asset with this id."
            : "Please try again in a moment."}
        </p>
        <Button className="mt-4" onClick={() => void q.refetch()}>
          Try again
        </Button>
      </div>
    );
  } else {
    body = <AssetBody d={q.data as AssetDetail} />;
  }

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-3xl px-4 pt-4 pb-16 lg:max-w-6xl lg:px-6 2xl:max-w-[1400px]">
        <Link
          href="/swipe"
          className="text-muted-foreground hover:text-foreground mb-3 inline-flex items-center gap-1 text-sm"
        >
          <ArrowLeft className="size-4" aria-hidden /> Back to Swipe
        </Link>
        {body}
      </main>
    </AppShell>
  );
}

function AssetBody({ d }: { d: AssetDetail }) {
  const { row, card } = d;
  const rwa = row.rwa!;
  const money = useMoney();
  const text = useLocalText();
  const now = useMinuteClock();
  const { defaultBuyUsd } = useSettings();
  const [buyOpen, setBuyOpen] = useState(false);
  const [buyKey, setBuyKey] = useState(0);
  const line = now === null ? null : marketLine(row.assetClass, row.tradable, now);
  const score = row.score;
  const units = row.priceUsd ? defaultBuyUsd / row.priceUsd : null;
  const block = buyBlock(row);
  const canBuy = !!card && !block && (row.tradable === true || row.tradable === "pending");

  return (
    // Phones/tablets: one column. Desktop: market data on the left, the "why" on the right,
    // centered in a max-width container next to the sidebar (no dead space at 1024–1920px).
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)] lg:items-start lg:gap-6 xl:gap-8">
      <div className="min-w-0 space-y-5">
        {/* Phones: logo + score on the first row, the title gets the full width below it (≤ 2 lines).
            sm+: logo · title · score in one row. */}
        <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2">
          <TokenAvatar src={row.imageUrl} symbol={row.symbol} size={56} />
          <div className="col-span-3 row-start-2 min-w-0 sm:col-span-1 sm:col-start-2 sm:row-start-1">
            <AssetTitle
              as="h1"
              size="hero"
              name={row.name}
              fullName={rwa.fullName}
              className="leading-tight font-extrabold tracking-tight"
            />
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="bg-foreground text-background rounded-md px-1.5 py-0.5 font-bold uppercase">
                {CLASS_LABEL[row.assetClass]}
              </span>
              <span className="font-semibold">{row.symbol}</span>
              <span className="text-muted-foreground">
                tracks {underlyingLabel(rwa.underlyingName, rwa.underlying)}
              </span>
              {rwa.issuerName && (
                <span
                  className={cn(
                    "flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold ring-1 ring-inset",
                    rwa.issuerRecognized
                      ? "bg-sky-400/10 text-sky-300 ring-sky-400/25"
                      : "bg-warn/10 text-warn ring-warn/30",
                  )}
                >
                  {rwa.issuerRecognized ? (
                    <BadgeCheck className="size-3" aria-hidden />
                  ) : (
                    <AlertTriangle className="size-3" aria-hidden />
                  )}
                  {rwa.issuerName}
                </span>
              )}
            </div>
          </div>
          <div className="col-start-3 row-start-1 flex flex-col items-center gap-2 max-sm:flex-row max-sm:items-center">
            {score && <SafetyGauge level={score.level} score={score.score} size={60} kind="quality" />}
            {row.solanaMint && <WatchStar row={row} />}
          </div>
        </header>

        <EligibilityNotice />

        <section className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-4xl font-bold tracking-tight tabular-nums">{money(row.priceUsd)}</p>
            {line && (
              <p
                className={cn(
                  "mt-1 text-sm font-semibold",
                  line.open ? "text-safe" : "text-muted-foreground",
                )}
              >
                {line.text}
              </p>
            )}
            {line?.note && <p className="text-muted-foreground text-xs">{line.note}</p>}
          </div>
          <div className="flex gap-1.5">
            <ChangePill label="1h" pct={row.change1hPct} size="md" />
            <ChangePill label="24h" pct={row.change24hPct} size="md" />
            <ChangePill label="7d" pct={row.change7dPct} size="md" />
          </div>
        </section>

        <AssetChart id={row.solanaMint ? row.id : rwa.rwaId} rwaId={rwa.rwaId} symbol={row.symbol} />

        {card && (
          <section className="bg-honey/[0.06] ring-honey/20 flex flex-col gap-2 rounded-2xl p-4 ring-1 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-sm">
              <Landmark className="text-honey size-5 shrink-0" aria-hidden />
              {units !== null && (
                <span>
                  <strong>{money(defaultBuyUsd, { whole: true })}</strong> buys{" "}
                  <span className="font-mono font-semibold">{formatUnits(units)}</span> {row.symbol}
                </span>
              )}
            </p>
            <Button
              size="lg"
              disabled={!canBuy}
              onClick={() => {
                setBuyKey((k) => k + 1);
                setBuyOpen(true);
              }}
              className="bg-safe text-safe-foreground hover:bg-safe/90"
            >
              <Zap aria-hidden />
              {block
                ? block.label
                : row.tradable === "market_closed"
                  ? "Buys open with the US market"
                  : row.tradable === false
                    ? "No Jupiter route right now"
                    : `Buy ${row.symbol}`}
            </Button>
          </section>
        )}
        {block && (
          <p className="text-muted-foreground -mt-2 text-sm" role="note">
            {block.reason} You can still save it to your watchlist and follow its details.
            {block.accessUrl && (
              <>
                {" "}
                <a
                  href={block.accessUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-foreground underline underline-offset-2"
                >
                  How to get access
                </a>
              </>
            )}
          </p>
        )}
        {!row.solanaMint && (
          <p className="text-muted-foreground rounded-xl bg-white/[0.04] p-3 text-sm">
            View only: this token isn&apos;t on Solana, so Tailswipe shows it for research only.
          </p>
        )}

        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat
            label="Solana liquidity"
            value={row.via === "rfq" ? "Market makers" : money(row.solanaLiquidityUsd, { compact: true })}
          />
          <Stat label="24h volume" value={money(row.volume24hUsd, { compact: true })} />
          <Stat
            label="vs market avg"
            value={trackingText(rwa.trackingPct)}
            hint={money(rwa.referencePriceUsd)}
          />
          <Stat label="Holders" value={row.holders === null ? "?" : formatCountCompact(row.holders)} />
          <Stat label="Market cap" value={money(row.marketCapUsd, { compact: true })} />
          <Stat
            label="Jupiter route"
            value={
              row.tradable === "market_closed"
                ? "Market hours"
                : row.tradable === false
                  ? "None now"
                  : row.via === "rfq"
                    ? "RFQ"
                    : row.via === "pool"
                      ? "Pools"
                      : "Checking…"
            }
          />
          <Stat
            label="Mint / freeze"
            value={`${yn(rwa.mintAuthority)} / ${yn(rwa.freezeAuthority)}`}
            hint="Issuer-controlled"
          />
          <Stat label="Venues" value={rwa.venueCount === null ? "?" : String(rwa.venueCount)} />
          {/* Market → Name: the full CoinGecko name (the title drops the issuer suffix the badge shows). */}
          <div className="col-span-2 rounded-xl bg-white/[0.04] px-3 py-2 ring-1 ring-white/[0.06] ring-inset sm:col-span-4">
            <dt className="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">Name</dt>
            <dd className="text-sm font-semibold [overflow-wrap:anywhere]">{rwa.fullName ?? row.name}</dd>
          </div>
        </dl>
      </div>
      <div className="mt-5 min-w-0 space-y-5 lg:mt-0">
        {score && (
          <section aria-labelledby="why">
            <h2 id="why" className="mb-2 text-sm font-semibold">
              Why this Quality score
            </h2>
            <ul className="space-y-2">
              {score.reasons.map((r) => {
                const t = TONE[r.tone];
                return (
                  <li key={r.text} className="flex items-start gap-2 text-sm">
                    <t.Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", t.className)} />
                    {text(r.text)}
                  </li>
                );
              })}
            </ul>
            <p className="text-muted-foreground mt-2 text-xs">
              Asset Quality Score: issuer, Solana liquidity, how closely the price tracks the average across
              tokenized versions, trading volume, venues and holders. &quot;Market average&quot; is not the
              stock exchange price.
            </p>
          </section>
        )}

        {d.siblings.length > 0 && (
          <section aria-labelledby="sibs">
            <h2 id="sibs" className="mb-2 text-sm font-semibold">
              Other tokenized versions of {underlyingLabel(rwa.underlyingName, rwa.underlying)}
            </h2>
            <ul className="divide-border/60 divide-y rounded-2xl bg-white/[0.03] ring-1 ring-white/[0.06]">
              {d.siblings.map((s) => (
                <SiblingRow key={s.id} s={s} />
              ))}
            </ul>
          </section>
        )}

        <Venues rwaId={rwa.rwaId} />

        {row.solanaMint && (
          <a
            className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-sm"
            href={`https://solscan.io/token/${row.solanaMint}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Token mint on Solscan <ExternalLink className="size-3.5" aria-hidden />
          </a>
        )}

        <div className="flex items-center justify-between gap-2">
          <ApiTag section="rwa.detail" />
          <CoinGeckoAttribution />
        </div>
        <p className="text-muted-foreground text-xs">
          Not financial advice.{" "}
          {tokenFootnote({
            assetClass: row.assetClass,
            issuerName: rwa.issuerName,
            underlyingName: rwa.underlyingName,
          })}
        </p>

        {card && <BuySheet key={buyKey} card={card} open={buyOpen} onOpenChange={setBuyOpen} />}
      </div>
    </div>
  );
}

function WatchStar({ row }: { row: AssetRow }) {
  const saved = useWatchlist().some((w) => w.mint === row.solanaMint);
  return (
    <button
      type="button"
      aria-pressed={saved}
      onClick={() => {
        const now = toggleWatchRow(row);
        toast(now ? `Saved ${row.symbol} to your watchlist` : `Removed ${row.symbol} from your watchlist`);
      }}
      className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-white/10 hover:bg-white/5"
    >
      <Star
        className={cn("size-3.5", saved ? "fill-honey text-honey" : "text-muted-foreground")}
        aria-hidden
      />
      {saved ? "Saved" : "Save"}
    </button>
  );
}

const yn = (v: boolean | null) => (v === null ? "?" : v ? "yes" : "no");

function SiblingRow({ s }: { s: AssetRow }) {
  const money = useMoney();
  const inner = (
    <>
      <TokenAvatar src={s.imageUrl} symbol={s.symbol} size={28} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold [overflow-wrap:anywhere]">{s.symbol}</p>
        <p className="text-muted-foreground text-xs [overflow-wrap:anywhere]">
          {s.rwa?.issuerName ?? "Unknown issuer"}
          {s.solanaMint ? " · Solana" : " · other chain"}
        </p>
      </div>
      <span className="font-mono text-sm tabular-nums">{money(s.priceUsd)}</span>
      {s.score && (
        <span
          className={cn(
            "w-8 text-right font-mono text-xs font-semibold",
            s.score.level === "green"
              ? "text-safe"
              : s.score.level === "yellow"
                ? "text-warn"
                : "text-danger",
          )}
          aria-label={`Quality ${s.score.score}`}
        >
          {s.score.score}
        </span>
      )}
    </>
  );
  return (
    <li>
      {s.solanaMint ? (
        <Link href={`/asset/${s.id}`} className="hover:bg-muted/40 flex items-center gap-3 px-3 py-2">
          {inner}
        </Link>
      ) : (
        <div className="flex items-center gap-3 px-3 py-2 opacity-80">{inner}</div>
      )}
    </li>
  );
}

function Venues({ rwaId }: { rwaId: string }) {
  const money = useMoney();
  const { id } = useParams<{ id: string }>();
  const q = useQuery({
    queryKey: ["asset-venues", rwaId],
    queryFn: () => fetchJson<{ venues: Venue[] }>(`/api/asset/${id}/venues?rwa=${rwaId}`),
    staleTime: 300_000,
    retry: 1,
  });
  return (
    <section aria-labelledby="venues">
      <h2 id="venues" className="mb-2 text-sm font-semibold">
        Where it trades
      </h2>
      {q.isPending ? (
        <div className="bg-muted/50 h-24 animate-pulse rounded-2xl" aria-hidden />
      ) : q.isError || !q.data?.venues.length ? (
        <p className="text-muted-foreground text-sm">No venue data right now.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl ring-1 ring-white/[0.06]">
          <table className="w-full text-sm">
            <thead className="text-muted-foreground text-left text-[11px] uppercase">
              <tr>
                <th className="px-3 py-2 font-medium">Venue</th>
                <th className="px-3 py-2 font-medium">Pair</th>
                <th className="px-3 py-2 text-right font-medium">Price</th>
                <th className="px-3 py-2 text-right font-medium">24h volume</th>
              </tr>
            </thead>
            <tbody className="divide-border/60 divide-y">
              {q.data.venues.slice(0, 10).map((v, i) => (
                <tr key={`${v.market}-${v.pair}-${i}`}>
                  <td className="px-3 py-2">
                    {v.url ? (
                      <a href={v.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                        {v.market}
                      </a>
                    ) : (
                      v.market
                    )}
                  </td>
                  <td className="text-muted-foreground px-3 py-2 font-mono text-xs">{v.pair}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{money(v.priceUsd)}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {money(v.volumeUsd, { compact: true })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ApiTag section="rwa.venues" className="mt-2" />
    </section>
  );
}
