import type { AssetTab } from "@/lib/assets/types";
import type { FeedCard } from "./types";

/** A meme falling harder than this in 24h stays out of the ticker unless "Show risky tokens" is on. */
export const TICKER_CRASH_PCT = -40;
export const TICKER_MAX = 14;

/**
 * Which cards may scroll past in the live ticker. Red tokens never do (whatever the setting): the
 * ticker is a teaser, not a feed. Memes in free fall are hidden unless the user opted into risky
 * tokens. Real-world assets show green and yellow only.
 */
export function tickerEligible(c: FeedCard, showRisky: boolean): boolean {
  if (c.safety.level === "red") return false;
  if (c.rwa) return true;
  return showRisky || c.change24hPct === null || c.change24hPct >= TICKER_CRASH_PCT;
}

/** Memes: biggest movers first. Real-world assets keep the feed's order (most liquid first). */
export function tickerItems(cards: readonly FeedCard[], showRisky: boolean, max = TICKER_MAX): FeedCard[] {
  const ok = cards.filter((c) => tickerEligible(c, showRisky));
  const memes = ok.some((c) => !c.rwa);
  return (
    memes ? [...ok].sort((a, b) => Math.abs(b.change24hPct ?? 0) - Math.abs(a.change24hPct ?? 0)) : ok
  ).slice(0, max);
}

/** "All" tab: real-world assets and safe memes, alternating. */
export function mixTicker(
  rwas: readonly FeedCard[],
  memes: readonly FeedCard[],
  max = TICKER_MAX,
): FeedCard[] {
  const out: FeedCard[] = [];
  for (let i = 0; out.length < max && (i < rwas.length || i < memes.length); i++) {
    if (rwas[i]) out.push(rwas[i]!);
    if (memes[i] && out.length < max) out.push(memes[i]!);
  }
  return out;
}

/** What the ticker should load for a tab: the meme feed, an asset-class feed, or both ("all"). */
export function tickerSources(tab: AssetTab): {
  meme: boolean;
  rwaClass: Exclude<AssetTab, "all" | "meme"> | null;
} {
  if (tab === "meme") return { meme: true, rwaClass: null };
  if (tab === "all") return { meme: true, rwaClass: "stock" };
  return { meme: false, rwaClass: tab };
}
