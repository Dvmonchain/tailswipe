"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { TokenAvatar } from "@/components/token/TokenAvatar";
import { fetchJson } from "@/lib/client/api";
import { useMoney } from "@/lib/client/rates";
import type { FeedResponse } from "@/lib/feed/types";
import { cn } from "@/lib/utils";

/**
 * A scrolling strip of what's moving on Solana right now (CoinGecko trending
 * pools, same server cache as the feed). Pauses on hover; static for reduced motion.
 */
export function LiveTicker({ className }: { className?: string }) {
  const money = useMoney();
  const { data } = useQuery({
    queryKey: ["ticker"],
    queryFn: () => fetchJson<FeedResponse>("/api/feed?mode=trending&cursor=1&showRisky=false"),
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
  const items = [...(data?.cards ?? [])].sort((a, b) => Math.abs(b.change24hPct ?? 0) - Math.abs(a.change24hPct ?? 0)).slice(0, 14);

  return (
    <div
      className={cn("relative flex h-9 items-center overflow-hidden border-y border-white/[0.06] bg-black/30 text-[13px]", className)}
      aria-label="Trending on Solana"
    >
      <span className="z-10 flex h-full shrink-0 items-center gap-1.5 bg-background/95 pr-3 pl-4 text-[11px] font-bold tracking-wider text-honey uppercase">
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-honey opacity-60 motion-reduce:hidden" />
          <span className="relative inline-flex size-2 rounded-full bg-honey" />
        </span>
        Live
      </span>
      {items.length === 0 ? (
        <span className="text-muted-foreground">Loading what&apos;s moving…</span>
      ) : (
        <div className="min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_24px,black_calc(100%-48px),transparent)]">
          <ul className="ts-marquee flex w-max gap-6 pl-2" style={{ ["--ts-marquee-duration" as string]: `${items.length * 5}s` }}>
            {[...items, ...items].map((c, i) => {
              const up = (c.change24hPct ?? 0) >= 0;
              return (
                <li key={`${c.mint}-${i}`} aria-hidden={i >= items.length || undefined}>
                  <Link
                    href={`/token/${c.mint}?pool=${c.poolAddress}`}
                    tabIndex={i >= items.length ? -1 : undefined}
                    className="flex items-center gap-1.5 whitespace-nowrap hover:text-honey"
                  >
                    <TokenAvatar src={c.imageUrl} symbol={c.symbol} size={18} />
                    <span className="font-semibold">${c.symbol}</span>
                    <span className="font-mono text-muted-foreground tabular-nums">{money(c.priceUsd, { subscript: true })}</span>
                    <span className={cn("font-mono font-semibold tabular-nums", up ? "text-safe" : "text-danger")}>
                      {c.change24hPct === null ? "" : `${up ? "+" : ""}${c.change24hPct.toFixed(1)}%`}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
