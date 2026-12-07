"use client";

import type { FeedCard } from "@/lib/feed/types";
import type { SafetyLevel } from "@/lib/safety/score";
import { createLocalStore } from "./localStore";

/** A saved token (★). Stored in this browser only, like My Snipes. */
export interface WatchItem {
  mint: string;
  poolAddress: string;
  symbol: string;
  name: string;
  imageUrl: string | null;
  priceUsdAtSave: number | null;
  level: SafetyLevel;
  score: number;
  savedAt: string;
}

const MAX = 100;
const EMPTY: WatchItem[] = [];
const store = createLocalStore<WatchItem[]>("tailswipe:watch:v1", EMPTY, (v): v is WatchItem[] => Array.isArray(v));

export const useWatchlist = store.use;

export function isWatched(mint: string) {
  return store.get().some((w) => w.mint === mint);
}

/** Adds or removes a token; returns true if it is now saved. */
export function toggleWatch(card: FeedCard): boolean {
  const list = store.get();
  if (list.some((w) => w.mint === card.mint)) {
    store.set(list.filter((w) => w.mint !== card.mint));
    return false;
  }
  const item: WatchItem = {
    mint: card.mint,
    poolAddress: card.poolAddress,
    symbol: card.symbol,
    name: card.name,
    imageUrl: card.imageUrl,
    priceUsdAtSave: card.priceUsd,
    level: card.safety.level,
    score: card.safety.score,
    savedAt: new Date().toISOString(),
  };
  store.set([item, ...list].slice(0, MAX));
  return true;
}

export function removeWatch(mint: string) {
  store.set(store.get().filter((w) => w.mint !== mint));
}
