"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { TokenAvatar } from "@/components/token/TokenAvatar";
import { fetchJson } from "@/lib/client/api";
import { useMoney } from "@/lib/client/rates";
import { useSettings } from "@/lib/client/settings";
import type { AssetTab } from "@/lib/assets/types";
import { mixTicker, tickerItems, tickerSources } from "@/lib/feed/ticker";
import type { FeedCard, FeedResponse } from "@/lib/feed/types";
import { cn } from "@/lib/utils";

const DOT = { green: "bg-safe", yellow: "bg-warn", red: "bg-danger" } as const;
const DOT_LABEL = { green: "Safer", yellow: "Caution", red: "High risk" } as const;

const LABEL: Record<AssetTab, string> = {
  all: "Moving on Solana",
  meme: "Trending memecoins on Solana",
  stock: "Tokenized stocks on Solana",
  etf: "Tokenized ETFs on Solana",
  commodity: "Tokenized commodities on Solana",
  pre_ipo: "Pre-IPO tokens on Solana",
};

/**
 * A scrolling strip of what's moving on Solana right now, following the active asset class:
 * memes (CoinGecko trending pools), one class of real-world assets (most liquid first), or both on
 * "All". Same server cache as the feed. Red tokens never appear (see lib/feed/ticker.ts).
 * Pauses on hover; static for reduced motion.
 */
export function LiveTicker({ className, assetClass = "all" }: { className?: string; assetClass?: AssetTab }) {
  const money = useMoney();
  const { showRisky } = useSettings();
  const src = tickerSources(assetClass);
  const memes = useQuery({
    queryKey: ["ticker", "meme", showRisky],
    queryFn: () => fetchJson<FeedResponse>(`/api/feed?mode=trending&cursor=1&showRisky=${showRisky}`),
    staleTime: 60_000,
    refetchInterval: 60_000,
    enabled: src.meme,
  });
  const rwas = useQuery({
    queryKey: ["ticker", src.rwaClass],
    queryFn: () => fetchJson<FeedResponse>(`/api/feed?assetClass=${src.rwaClass}&mode=liquid`),
    staleTime: 60_000,
    refetchInterval: (q) => (q.state.data?.loading ? 5_000 : 120_000),
    enabled: src.rwaClass !== null,
  });
  const memeItems = src.meme ? tickerItems(memes.data?.cards ?? [], showRisky) : [];
  const rwaItems = src.rwaClass ? tickerItems(rwas.data?.cards ?? [], showRisky) : [];
  const items: FeedCard[] =
    assetClass === "all" ? mixTicker(rwaItems, memeItems) : src.meme ? memeItems : rwaItems;

  return (
    <div
      className={cn(
        "relative flex h-9 items-center overflow-hidden border-y border-white/[0.06] bg-black/30 text-[13px]",
        className,
      )}
      aria-label={LABEL[assetClass]}
    >
      <span className="bg-background/95 text-honey z-10 flex h-full shrink-0 items-center gap-1.5 pr-3 pl-4 text-[11px] font-bold tracking-wider uppercase">
        <span className="relative flex size-2">
          <span className="bg-honey absolute inline-flex size-full animate-ping rounded-full opacity-60 motion-reduce:hidden" />
          <span className="bg-honey relative inline-flex size-2 rounded-full" />
        </span>
        <span className="max-[420px]:sr-only">Live</span>
      </span>
      {items.length === 0 ? (
        <span className="text-muted-foreground">Loading what&apos;s moving…</span>
      ) : (
        <div className="min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_24px,black_calc(100%-48px),transparent)]">
          <ul
            className="ts-marquee flex w-max gap-6 pl-2"
            style={{ ["--ts-marquee-duration" as string]: `${items.length * 5}s` }}
          >
            {[...items, ...items].map((c, i) => {
              const up = (c.change24hPct ?? 0) >= 0;
              return (
                <li key={`${c.mint}-${i}`} aria-hidden={i >= items.length || undefined}>
                  <Link
                    href={c.rwa ? `/asset/${c.rwa.assetId}` : `/token/${c.mint}?pool=${c.poolAddress}`}
                    tabIndex={i >= items.length ? -1 : undefined}
                    className="hover:text-honey flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <span
                      className={cn("size-2 shrink-0 rounded-full", DOT[c.safety.level])}
                      title={DOT_LABEL[c.safety.level]}
                    >
                      <span className="sr-only">{DOT_LABEL[c.safety.level]}: </span>
                    </span>
                    <TokenAvatar src={c.imageUrl} symbol={c.symbol} size={18} />
                    <span className="font-semibold">{c.rwa ? c.symbol : `$${c.symbol}`}</span>
                    <span className="text-muted-foreground font-mono tabular-nums">
                      {money(c.priceUsd, { subscript: true })}
                    </span>
                    <span
                      className={cn("font-mono font-semibold tabular-nums", up ? "text-safe" : "text-danger")}
                    >
                      {c.change24hPct === null ? "" : `${up ? "+" : ""}${c.change24hPct.toFixed(1)}%`}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <span className="bg-background/95 z-10 flex h-full shrink-0 items-center pr-4 pl-3 text-[11px] whitespace-nowrap">
        <CoinGeckoAttribution />
      </span>
    </div>
  );
}
