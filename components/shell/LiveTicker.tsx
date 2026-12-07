"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { TokenAvatar } from "@/components/token/TokenAvatar";
import { fetchJson } from "@/lib/client/api";
import { useMoney } from "@/lib/client/rates";
import { useSettings } from "@/lib/client/settings";
import type { FeedResponse } from "@/lib/feed/types";
import { cn } from "@/lib/utils";

const DOT = { green: "bg-safe", yellow: "bg-warn", red: "bg-danger" } as const;
const DOT_LABEL = { green: "Safer", yellow: "Caution", red: "High risk" } as const;

/**
 * A scrolling strip of what's moving on Solana right now (CoinGecko trending
 * pools, same server cache as the feed). Pauses on hover; static for reduced motion.
 */
export function LiveTicker({ className }: { className?: string }) {
  const money = useMoney();
  // Same safety engine and rule as the feed: red tokens stay hidden unless you chose to see them.
  const { showRisky } = useSettings();
  const { data } = useQuery({
    queryKey: ["ticker", showRisky],
    queryFn: () => fetchJson<FeedResponse>(`/api/feed?mode=trending&cursor=1&showRisky=${showRisky}`),
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
  const items = [...(data?.cards ?? [])]
    .filter((c) => showRisky || c.safety.level !== "red")
    .sort((a, b) => Math.abs(b.change24hPct ?? 0) - Math.abs(a.change24hPct ?? 0))
    .slice(0, 14);

  return (
    <div
      className={cn(
        "relative flex h-9 items-center overflow-hidden border-y border-white/[0.06] bg-black/30 text-[13px]",
        className,
      )}
      aria-label="Trending on Solana"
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
                    href={`/token/${c.mint}?pool=${c.poolAddress}`}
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
                    <span className="font-semibold">${c.symbol}</span>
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
