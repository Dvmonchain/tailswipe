import type { FeedCard } from "./types";

/**
 * Merges freshly fetched cards into the user's current queue.
 * - Keeps the existing order, so the card on screen never jumps.
 * - Refreshes the data of cards already queued (new price, new safety).
 * - Drops queued cards that have since turned red when risky tokens are hidden.
 * - Appends new cards that haven't been seen yet.
 */
/**
 * The Risky switch picks one of two lists, never a mix: off = safer and caution tokens
 * (high-risk hidden); on = high-risk tokens only.
 */
export function inView(c: FeedCard, riskyOnly: boolean): boolean {
  return (c.safety.level === "red") === riskyOnly;
}

export function mergeQueue(
  prev: readonly FeedCard[],
  incoming: readonly FeedCard[],
  seen: ReadonlySet<string>,
  showRisky: boolean,
): FeedCard[] {
  const latest = new Map(incoming.map((c) => [c.mint, c]));
  const out: FeedCard[] = [];
  const inQueue = new Set<string>();
  for (const c of prev) {
    if (seen.has(c.mint) || inQueue.has(c.mint)) continue;
    const next = latest.get(c.mint) ?? c;
    if (!inView(next, showRisky)) continue;
    out.push(next);
    inQueue.add(c.mint);
  }
  for (const c of incoming) {
    if (seen.has(c.mint) || inQueue.has(c.mint)) continue;
    if (!inView(c, showRisky)) continue;
    out.push(c);
    inQueue.add(c.mint);
  }
  return out;
}
