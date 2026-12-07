"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Bell, Eye, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { TokenAvatar } from "@/components/token/TokenAvatar";
import { fetchJson } from "@/lib/client/api";
import { useMoney } from "@/lib/client/rates";
import { useSettings } from "@/lib/client/settings";
import type { FeedResponse } from "@/lib/feed/types";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    Icon: Star,
    title: "Star a card",
    body: "Not ready to buy? Tap the ☆ under any card, or press S on a keyboard. Nothing is spent.",
  },
  {
    Icon: Eye,
    title: "Watch it move",
    body: "Your Watchlist refreshes prices from CoinGecko every 30 seconds and shows how far each token has moved since the moment you saved it, next to its safety colour.",
  },
  {
    Icon: Bell,
    title: "Decide when you're sure",
    body: "Open the details, snipe $1, or let it go. One tap removes a token.",
  },
];

const DOT = { green: "bg-safe", yellow: "bg-warn", red: "bg-danger" } as const;

/** What the Watchlist is and how to use it, without leaving the home page. */
export function WatchlistExplainer() {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  const money = useMoney();
  const { showRisky } = useSettings();
  // Same query (and cache) as the ticker: no extra CoinGecko calls.
  const { data } = useQuery({
    queryKey: ["ticker", showRisky],
    queryFn: () => fetchJson<FeedResponse>(`/api/feed?mode=trending&cursor=1&showRisky=${showRisky}`),
    staleTime: 60_000,
  });
  const rows = (data?.cards ?? []).filter((c) => c.safety.level !== "red").slice(0, 4);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e?.isIntersecting && setSeen(true), { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section
      id="watchlist"
      aria-labelledby="watchlist-title"
      className="mx-auto grid w-full max-w-6xl scroll-mt-4 items-center gap-10 px-5 py-20 outline-none lg:grid-cols-[1.05fr_1fr] lg:gap-16"
    >
      <div>
        <p className="text-honey flex items-center gap-2 text-xs font-bold tracking-widest uppercase">
          <Star className="fill-honey size-3.5" aria-hidden /> Watchlist
        </p>
        <h2 id="watchlist-title" className="mt-3 text-3xl font-black tracking-tight text-balance sm:text-5xl">
          Star it now. <span className="ts-honey-text">Decide later.</span>
        </h2>
        <p className="text-muted-foreground mt-4 max-w-xl text-lg text-pretty">
          The Watchlist is where tokens wait while you think. Save anything that catches your eye, then come
          back and see what it did before you put in a cent.
        </p>

        <ol className="mt-8 space-y-5">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-4">
              <span className="bg-honey/15 text-honey ring-honey/30 relative grid size-11 shrink-0 place-items-center rounded-2xl ring-1">
                <s.Icon className="size-5" aria-hidden />
                <span className="bg-honey text-honey-foreground absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full text-[11px] font-black">
                  {i + 1}
                </span>
              </span>
              <div>
                <h3 className="font-bold">{s.title}</h3>
                <p className="text-muted-foreground mt-0.5 text-[15px] leading-relaxed">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <p className="text-muted-foreground mt-7 rounded-2xl bg-white/[0.03] p-4 text-sm ring-1 ring-white/10">
          <span className="text-foreground font-semibold">Private by default.</span> Your Watchlist lives in
          this browser only: no account, no wallet, no sign-up. It holds up to 100 tokens.
        </p>

        <Link
          href="/saved"
          className="text-honey hover:text-foreground mt-6 inline-flex items-center gap-2 font-bold"
        >
          Open your Watchlist <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>

      {/* Live example: real trending tokens, stars filling in as if you'd just saved them */}
      <div ref={ref} className="relative">
        <div aria-hidden className="bg-honey/20 absolute -inset-6 -z-10 rounded-[40px] blur-3xl" />
        <div className="bg-card/80 rounded-[28px] p-5 ring-1 ring-white/10 backdrop-blur sm:p-6">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-2 font-bold">
              <Star className="fill-honey text-honey size-4" aria-hidden /> Watchlist
            </p>
            <span className="text-muted-foreground rounded-full bg-white/5 px-2.5 py-1 text-[11px] font-semibold tracking-wide uppercase">
              Example · live prices
            </span>
          </div>
          <ul className="mt-4 space-y-2" aria-label="Example watchlist with live prices">
            {rows.length === 0
              ? [0, 1, 2, 3].map((k) => (
                  <li key={k} className="h-[60px] animate-pulse rounded-2xl bg-white/5" />
                ))
              : rows.map((c, i) => {
                  const up = (c.change24hPct ?? 0) >= 0;
                  return (
                    <li
                      key={c.mint}
                      className={cn(
                        "flex items-center gap-3 rounded-2xl bg-white/[0.03] px-3 py-2.5 ring-1 ring-white/[0.06] transition-all duration-500",
                        seen ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
                      )}
                      style={{ transitionDelay: `${i * 140}ms` }}
                    >
                      <TokenAvatar src={c.imageUrl} symbol={c.symbol} size={34} />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 truncate font-bold">
                          <span
                            className={cn("size-2 shrink-0 rounded-full", DOT[c.safety.level])}
                            aria-hidden
                          />
                          ${c.symbol}
                        </p>
                        <p className="text-muted-foreground font-mono text-xs tabular-nums">
                          {money(c.priceUsd, { subscript: true })}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "font-mono text-sm font-bold tabular-nums",
                          up ? "text-safe" : "text-danger",
                        )}
                      >
                        {c.change24hPct === null ? "" : `${up ? "+" : ""}${c.change24hPct.toFixed(1)}%`}
                        <span className="text-muted-foreground ml-1 text-[10px] font-semibold">24h</span>
                      </span>
                      <Star
                        aria-hidden
                        className={cn(
                          "size-5 transition-all duration-500",
                          seen ? "fill-honey text-honey scale-110" : "text-white/30",
                        )}
                        style={{ transitionDelay: `${400 + i * 260}ms` }}
                      />
                      <Trash2 aria-hidden className="text-muted-foreground/50 size-4 max-sm:hidden" />
                    </li>
                  );
                })}
          </ul>
          <CoinGeckoAttribution className="mt-4 flex justify-center" />
        </div>
      </div>
    </section>
  );
}
