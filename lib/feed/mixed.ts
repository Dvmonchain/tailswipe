import type { FeedCard } from "./types";

/**
 * "All" tab: one tokenized-asset card after every `every` meme cards, so Swipe stays meme-first
 * while stocks, ETFs and commodities show up regularly. Leftovers from either side go at the end.
 */
export function interleave(memes: FeedCard[], rwas: FeedCard[], every = 3): FeedCard[] {
  const out: FeedCard[] = [];
  let r = 0;
  memes.forEach((m, i) => {
    out.push(m);
    if ((i + 1) % every === 0 && r < rwas.length) out.push(rwas[r++]);
  });
  return out.concat(rwas.slice(r));
}
