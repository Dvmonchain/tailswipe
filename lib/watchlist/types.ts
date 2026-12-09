import { z } from "zod";
import { AssetClassSchema } from "@/lib/assets/types";

/** A saved asset (★): memes and tokenized assets. Shared by Swipe, Analyst and the watchlist page. */
export const WatchItemSchema = z.object({
  mint: z.string().min(1).max(64),
  poolAddress: z.string().max(64),
  symbol: z.string().max(40),
  name: z.string().max(120),
  imageUrl: z.string().max(500).nullable(),
  priceUsdAtSave: z.number().nullable(),
  level: z.enum(["green", "yellow", "red"]),
  score: z.number(),
  savedAt: z.string().max(40),
  /** Tokenized assets: CoinGecko coin id, links to /asset/[id]. */
  assetId: z.string().max(100).optional(),
  assetClass: AssetClassSchema.optional(),
});
export type WatchItem = z.infer<typeof WatchItemSchema>;

export const WATCH_MAX = 100;

/** Where a saved item opens. */
export function watchHref(w: Pick<WatchItem, "mint" | "poolAddress" | "assetId">): string {
  if (w.assetId) return `/asset/${w.assetId}`;
  return `/token/${w.mint}${w.poolAddress ? `?pool=${w.poolAddress}` : ""}`;
}

/** Union of two lists by mint; the most recently saved copy wins; newest first, capped. */
export function mergeWatchlists(a: readonly WatchItem[], b: readonly WatchItem[]): WatchItem[] {
  const byMint = new Map<string, WatchItem>();
  for (const w of [...a, ...b]) {
    const prev = byMint.get(w.mint);
    if (!prev || Date.parse(w.savedAt) > Date.parse(prev.savedAt)) byMint.set(w.mint, w);
  }
  return [...byMint.values()]
    .sort((x, y) => Date.parse(y.savedAt) - Date.parse(x.savedAt))
    .slice(0, WATCH_MAX);
}

/**
 * The text a wallet signs to sync its watchlist. It binds the wallet, a timestamp (the server
 * accepts 5 minutes) and a hash of the exact list being uploaded.
 */
export function syncMessage(wallet: string, isoTime: string, itemsHash: string): string {
  return `Tailswipe watchlist sync\nWallet: ${wallet}\nTime: ${isoTime}\nItems: ${itemsHash}\n\nThis only saves your watchlist. It costs nothing and moves no funds.`;
}

/** SHA-256 (hex) of the canonical JSON of the list. Works in the browser and on the server. */
export async function hashItems(items: readonly WatchItem[]): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(items));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
