"use client";

import type { AssetRow } from "@/lib/assets/types";
import type { FeedCard } from "@/lib/feed/types";
import { WATCH_MAX, type WatchItem } from "@/lib/watchlist/types";
import { createLocalStore } from "./localStore";

export type { WatchItem } from "@/lib/watchlist/types";

/** Saved assets (★), shared by Swipe and Analyst. Stored in this browser; optionally synced by wallet. */
const EMPTY: WatchItem[] = [];
const store = createLocalStore<WatchItem[]>("tailswipe:watch:v1", EMPTY, (v): v is WatchItem[] =>
  Array.isArray(v),
);

export const useWatchlist = store.use;

export function isWatched(mint: string) {
  return store.get().some((w) => w.mint === mint);
}

function toggle(item: WatchItem): boolean {
  const list = store.get();
  if (list.some((w) => w.mint === item.mint)) {
    store.set(list.filter((w) => w.mint !== item.mint));
    return false;
  }
  store.set([item, ...list].slice(0, WATCH_MAX));
  return true;
}

/** Adds or removes a swipe card; returns true if it is now saved. */
export function toggleWatch(card: FeedCard): boolean {
  return toggle({
    mint: card.mint,
    poolAddress: card.poolAddress,
    symbol: card.symbol,
    name: card.name,
    imageUrl: card.imageUrl,
    priceUsdAtSave: card.priceUsd,
    level: card.safety.level,
    score: card.safety.score,
    savedAt: new Date().toISOString(),
    ...(card.rwa && { assetId: card.rwa.assetId, assetClass: card.assetClass }),
  });
}

/** Adds or removes a screener row (Solana assets only: the list is keyed by mint). */
export function toggleWatchRow(row: AssetRow): boolean {
  if (!row.solanaMint) return false;
  return toggle({
    mint: row.solanaMint,
    poolAddress: row.poolAddress ?? "",
    symbol: row.symbol,
    name: row.name,
    imageUrl: row.imageUrl,
    priceUsdAtSave: row.priceUsd,
    level: row.score?.level ?? "yellow",
    score: row.score?.score ?? 0,
    savedAt: new Date().toISOString(),
    ...(row.assetClass !== "meme" && { assetId: row.id, assetClass: row.assetClass }),
  });
}

export function removeWatch(mint: string) {
  store.set(store.get().filter((w) => w.mint !== mint));
}

/** Replaces the list (after a wallet sync merged it on the server). */
export function replaceWatchlist(items: WatchItem[]) {
  store.set(items.slice(0, WATCH_MAX));
}
