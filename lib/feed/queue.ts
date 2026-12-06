import type { FeedCard } from "./types";

/**
 * Merges freshly fetched cards into the user's current queue.
 * - Keeps the existing order, so the card on screen never jumps.
 * - Refreshes the data of cards already queued (new price, new safety).
 * - Drops queued cards that have since turned red when risky tokens are hidden.
 * - Appends new cards that haven't been seen yet.
 */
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
    if (!showRisky && next.safety.level === "red") continue;
    out.push(next);
    inQueue.add(c.mint);
  }
  for (const c of incoming) {
    if (seen.has(c.mint) || inQueue.has(c.mint)) continue;
    if (!showRisky && c.safety.level === "red") continue;
    out.push(c);
    inQueue.add(c.mint);
  }
  return out;
}
