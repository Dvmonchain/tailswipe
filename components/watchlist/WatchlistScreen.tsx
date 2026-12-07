"use client";

import { useQuery } from "@tanstack/react-query";
import { Flame, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { ApiTag } from "@/components/api/ApiTag";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { AppShell } from "@/components/shell/AppShell";
import { TokenRow } from "@/components/token/TokenRow";
import { fetchJson } from "@/lib/client/api";
import { useSwipeStats } from "@/lib/client/swipeStats";
import { removeWatch, useWatchlist } from "@/lib/client/watchlist";
import type { PricesResponse } from "@/lib/snipes/types";

/** Saved tokens with live prices and the move since you saved them. */
export function WatchlistScreen() {
  const items = useWatchlist();
  const stats = useSwipeStats();
  const mints = items.slice(0, 30).map((i) => i.mint);

  const prices = useQuery({
    queryKey: ["prices", mints],
    queryFn: () => fetchJson<PricesResponse>(`/api/prices?mints=${mints.join(",")}`),
    enabled: mints.length > 0,
    refetchInterval: 30_000,
  });

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-2xl flex-1 px-3 py-4 sm:px-4">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black tracking-tight">Watchlist</h1>
            <p className="text-sm text-muted-foreground">Tokens you starred while swiping. Prices refresh every 30s.</p>
          </div>
          <ApiTag section="watchlist" />
        </div>

        <dl className="mb-4 grid grid-cols-3 gap-2">
          <Stat label="Judged" value={stats.swiped} />
          <Stat label="Risky dodged" value={stats.dodged} />
          <Stat label="Day streak" value={stats.streakDays} icon />
        </dl>

        {items.length === 0 ? (
          <div className="grid place-items-center gap-3 rounded-[28px] bg-card px-6 py-14 text-center ring-1 ring-white/[0.06]">
            <span className="grid size-14 place-items-center rounded-2xl bg-honey/10 text-honey">
              <Star className="size-7" aria-hidden />
            </span>
            <p className="text-lg font-bold">Nothing saved yet</p>
            <p className="max-w-xs text-sm text-muted-foreground">
              Tap the star (or press <kbd>S</kbd>) on any card to keep an eye on it without buying.
            </p>
            <Link
              href="/swipe"
              className="mt-1 rounded-full bg-honey px-5 py-2.5 text-sm font-bold text-honey-foreground hover:brightness-110"
            >
              Start swiping
            </Link>
          </div>
        ) : (
          <ul className="rounded-[28px] bg-card p-2 ring-1 ring-white/[0.06]" aria-label="Saved tokens">
            {items.map((item) => {
              const live = prices.data?.prices[item.mint]?.priceUsd ?? null;
              const since =
                live !== null && item.priceUsdAtSave ? (live / item.priceUsdAtSave - 1) * 100 : null;
              return (
                <li key={item.mint}>
                  <TokenRow
                    mint={item.mint}
                    poolAddress={item.poolAddress}
                    symbol={item.symbol}
                    name={item.name}
                    imageUrl={item.imageUrl}
                    priceUsd={live ?? item.priceUsdAtSave}
                    change24hPct={since}
                    changeLabel="Since saved"
                    level={item.level}
                    trailing={
                      <button
                        type="button"
                        onClick={() => removeWatch(item.mint)}
                        aria-label={`Remove ${item.symbol} from watchlist`}
                        className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-danger/10 hover:text-danger"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    }
                  />
                </li>
              );
            })}
          </ul>
        )}
        {items.length > 0 && (
          <p className="mt-2 px-2 text-xs text-muted-foreground">
            % = change since you saved it. Saved on this device only.
          </p>
        )}
        <CoinGeckoAttribution className="mt-6 justify-center" />
      </main>
    </AppShell>
  );
}

function Stat({ label, value, icon = false }: { label: string; value: number; icon?: boolean }) {
  return (
    <div className="rounded-2xl bg-surface px-3 py-2.5 ring-1 ring-white/[0.06]">
      <dt className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">{label}</dt>
      <dd className="flex items-center gap-1 font-mono text-xl font-bold tabular-nums">
        {icon && <Flame className="size-4 text-honey" aria-hidden />}
        {value}
      </dd>
    </div>
  );
}
