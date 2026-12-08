import "server-only";
import { getCache } from "@/lib/cache";
import { env } from "@/lib/env";
import { JupiterError, jupOrder } from "@/lib/jupiter/client";
import { USDC_MINT } from "@/lib/swap/constants";
import type { Tradable } from "@/lib/assets/types";

/**
 * "Tradable" = Jupiter returns a route for a $1 USDC → token quote. Read-only: no taker, no
 * transaction. Results are cached for 30 minutes.
 *
 * Jupiter's keyless /order allows 0.5 requests/second (1/s budget with a key), so checks run in a
 * single background queue, highest priority (most liquid) first. Until a mint is checked it's
 * "pending"; the buy sheet always re-quotes live, so "pending" never lets a bad buy through.
 */

const TTL_SECONDS = 30 * 60;
const GAP_MS = env.JUPITER_API_KEY ? 1_100 : 2_200;
const key = (mint: string) => `rwa:route:v2:${mint}`;

/** How Jupiter fills the order: "rfq" = JupiterZ market makers (e.g. Ondo), "pool" = public AMM pools. */
export type RouteVia = "rfq" | "pool" | null;
export interface RouteInfo {
  tradable: Tradable;
  via: RouteVia;
}
type Cached = { ok: boolean; via: RouteVia; closed?: boolean };
const toInfo = (v: Cached): RouteInfo => ({ tradable: v.closed ? "market_closed" : v.ok, via: v.via });
/** "Outside market hours" answers are re-checked sooner, so buys reopen promptly at 09:30 New York. */
const CLOSED_TTL_SECONDS = 15 * 60;

type Job = { mint: string; priority: number };
const queue = new Map<string, Job>();
const retries = new Map<string, number>();
let running = false;

const PENDING: RouteInfo = { tradable: "pending", via: null };

/** Cached result, or "pending" (and the mint is queued). */
export async function getRoute(mint: string, priority = 0): Promise<RouteInfo> {
  const hit = await getCache().get<Cached>(key(mint));
  if (hit !== undefined) return toInfo(hit);
  enqueueTradable([{ mint, priority }]);
  return PENDING;
}

/** Batch lookup without queueing; missing entries come back "pending". */
export async function peekRoutes(mints: string[]): Promise<Map<string, RouteInfo>> {
  const cache = getCache();
  const out = new Map<string, RouteInfo>();
  await Promise.all(
    mints.map(async (m) => {
      const v = await cache.get<Cached>(key(m));
      out.set(m, v === undefined ? PENDING : toInfo(v));
    }),
  );
  return out;
}

export function enqueueTradable(jobs: Job[]) {
  for (const j of jobs) {
    const prev = queue.get(j.mint);
    if (!prev || prev.priority < j.priority) queue.set(j.mint, j);
  }
  if (!running) void drain();
}

export function tradableQueueSize() {
  return queue.size;
}

/**
 * One quote. ok = routed; ok false = Jupiter says no route (HTTP 400); null = couldn't tell
 * (busy, timeout, network): not cached, retried later.
 */
export async function checkRoute(mint: string): Promise<Cached | null> {
  try {
    const o = await jupOrder({ inputMint: USDC_MINT, outputMint: mint, amount: "1000000" });
    const ok = Number(o.outAmount ?? 0) > 0;
    return { ok, via: !ok ? null : o.router === "jupiterz" ? "rfq" : "pool" };
  } catch (e) {
    if (e instanceof JupiterError && e.code === "BAD_REQUEST") {
      // Some tokenized stocks only fill during US market hours: that's "closed now", not "no route".
      if (/market hours/i.test(e.message)) return { ok: false, via: null, closed: true };
      return { ok: false, via: null };
    }
    return null;
  }
}

async function drain() {
  running = true;
  try {
    const cache = getCache();
    while (queue.size) {
      const next = [...queue.values()].sort((a, b) => b.priority - a.priority)[0]!;
      queue.delete(next.mint);
      if ((await cache.get<Cached>(key(next.mint))) !== undefined) continue;
      const ok = await checkRoute(next.mint);
      if (ok === null) {
        // Busy or unreachable: back off and try this mint again later, at lower priority.
        retries.set(next.mint, (retries.get(next.mint) ?? 0) + 1);
        if (retries.get(next.mint)! <= 3) queue.set(next.mint, { mint: next.mint, priority: next.priority - 1 });
        await new Promise((r) => setTimeout(r, 10_000));
        continue;
      }
      retries.delete(next.mint);
      await cache.set(key(next.mint), ok, ok.closed ? CLOSED_TTL_SECONDS : TTL_SECONDS);
      await new Promise((r) => setTimeout(r, GAP_MS));
    }
  } finally {
    running = false;
  }
}
