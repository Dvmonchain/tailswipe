import "server-only";
import { getCache } from "@/lib/cache";
import { env } from "@/lib/env";
import { JupiterError, jupOrder } from "@/lib/jupiter/client";
import { getMintAccount, simulateTransaction } from "@/lib/solana/rpc";
import { SOL_MINT, USDC_MINT } from "@/lib/swap/constants";
import type { Tradable } from "@/lib/assets/types";
import {
  BUY_REASON,
  classifyOrder,
  classifySimulation,
  decideBuyStatus,
  parseMintFacts,
  type BuyCheck,
  type BuyReason,
  type BuyStatus,
  type OrderVerdict,
} from "./buyStatus";

/**
 * Buyability check (see ./buyStatus for the rules), cached 30 minutes per mint:
 * 1. Read the mint account (Token-2022 extensions: frozen-by-default, transfer hook, paused,
 *    scaled UI multiplier, transfer fee).
 * 2. Jupiter /order: $1 USDC → token with a funded test wallet as taker, so Jupiter builds the
 *    real transaction.
 * 3. Simulate that transaction on Solana (sigVerify off, fresh blockhash). Nothing is signed or sent.
 * 4. Jupiter /order: ~$1 of SOL → token, to learn whether SOL works as a second way to pay.
 *
 * Jupiter's keyless /order allows 0.5 requests/second, so checks run in one background queue,
 * highest priority first (what people are looking at, then most liquid). Until a mint is checked
 * it is "checking"; the buy sheet always re-quotes and re-simulates with the real wallet.
 */

const TTL_SECONDS = 30 * 60;
/** "Outside market hours" answers are re-checked sooner, so buys reopen promptly at 09:30 New York. */
const CLOSED_TTL_SECONDS = 15 * 60;
/** A failed test buy may be transient (stale route, slippage): try again soon. */
const FAILED_TTL_SECONDS = 5 * 60;
const GAP_MS = env.JUPITER_API_KEY ? 1_100 : 2_200;
const key = (mint: string) => `rwa:buy:v4:${mint}`;
/**
 * Results are kept a day but count as fresh only for their TTL (30 min, 15 when market-closed, 5
 * after a failed test). A stale result is still served while a fresh check runs in the background,
 * so a token never flickers back to "checking" (and out of the feed) when its 30 minutes are up.
 */
const KEEP_SECONDS = 24 * 60 * 60;
type Stored = { check: BuyCheck; at: number };
const isStale = (v: Stored) => Date.now() - v.at > ttlFor(v.check) * 1000;
/** ≈ $1 of SOL in lamports for the SOL route check (amount only needs to be in the right range). */
const SOL_PROBE_LAMPORTS = "7000000";
/** Retry amount when Jupiter says $1 is under the minimum (Ondo: "minimum size of $1 USD"). */
const MIN_SIZE_USDC_UNITS = "1100000";

/** How Jupiter fills the order: "rfq" = JupiterZ market makers (e.g. Ondo), "pool" = public AMM pools. */
export type RouteVia = "rfq" | "pool" | null;
export interface RouteInfo {
  tradable: Tradable;
  via: RouteVia;
  buyStatus: BuyStatus;
  buyReason: BuyReason;
  payWith: ("USDC" | "SOL")[];
  uiMultiplier: number;
  transferFeeBps: number;
  /** Read from the mint on Solana (null until checked). */
  decimals: number | null;
}

export function toRouteInfo(c: BuyCheck): RouteInfo {
  return {
    tradable: c.marketClosed ? "market_closed" : c.status === "buyable",
    via: c.via,
    buyStatus: c.status,
    buyReason: c.reason,
    payWith: c.payWith,
    uiMultiplier: c.uiMultiplier,
    transferFeeBps: c.transferFeeBps,
    decimals: c.decimals ?? null,
  };
}

export const PENDING_ROUTE: RouteInfo = {
  tradable: "pending",
  via: null,
  buyStatus: "checking",
  buyReason: "checking",
  payWith: [],
  uiMultiplier: 1,
  transferFeeBps: 0,
  decimals: null,
};
export const NOT_ON_SOLANA: RouteInfo = {
  tradable: false,
  via: null,
  buyStatus: "not_on_solana",
  buyReason: "not_on_solana",
  payWith: [],
  uiMultiplier: 1,
  transferFeeBps: 0,
  decimals: null,
};

type Job = { mint: string; priority: number };
const queue = new Map<string, Job>();
const retries = new Map<string, number>();
let running = false;
/** The drain in progress, so route handlers can hand it to `after()` and keep it alive on Vercel. */
let draining: Promise<void> | null = null;

/** Cached result, or "checking" (and the mint is queued). */
export async function getRoute(mint: string, priority = 0): Promise<RouteInfo> {
  const hit = await getCache().get<Stored>(key(mint));
  if (hit === undefined || isStale(hit)) enqueueTradable([{ mint, priority }]);
  return hit ? toRouteInfo(hit.check) : PENDING_ROUTE;
}

/** Batch lookup; missing entries come back "checking". Stale ones are served and queued for a refresh. */
export async function peekRoutes(mints: string[]): Promise<Map<string, RouteInfo>> {
  const cache = getCache();
  const out = new Map<string, RouteInfo>();
  const stale: Job[] = [];
  // One batched read for every mint (was one Redis command per mint, per request).
  const found = await cache.getMany<Stored>(mints.map(key));
  for (const m of mints) {
    const v = found.get(key(m));
    out.set(m, v === undefined ? PENDING_ROUTE : toRouteInfo(v.check));
    if (v && isStale(v)) stale.push({ mint: m, priority: 0 });
  }
  if (stale.length) enqueueTradable(stale);
  return out;
}

export function enqueueTradable(jobs: Job[]) {
  for (const j of jobs) {
    const prev = queue.get(j.mint);
    if (!prev || prev.priority < j.priority) queue.set(j.mint, j);
  }
  if (!running) draining = drain().finally(() => (draining = null));
}

/** Buy checks still running in this process, or null. Pass to `after()` from route handlers. */
export function currentBuyChecks(): Promise<void> | null {
  return draining;
}

export function tradableQueueSize() {
  return queue.size;
}

/** Couldn't tell (busy, timeout, network): not cached, retried later. */
class Inconclusive extends Error {}

async function order(
  inputMint: string,
  outputMint: string,
  amount: string,
  taker?: string,
): Promise<{ verdict: OrderVerdict; tx: string | null }> {
  try {
    const o = await jupOrder({ inputMint, outputMint, amount, taker });
    const verdict = classifyOrder({
      ok: true,
      outAmount: o.outAmount,
      transaction: o.transaction,
      router: o.router,
      error: o.error ?? o.errorMessage,
      errorCode: o.errorCode,
    });
    return { verdict, tx: o.transaction || null };
  } catch (e) {
    if (e instanceof JupiterError && e.code === "BAD_REQUEST") {
      return { verdict: classifyOrder({ ok: false, message: e.message }), tx: null };
    }
    throw new Inconclusive(e instanceof Error ? e.message : "order failed");
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The full check for one mint. Throws Inconclusive when an upstream couldn't answer. */
export async function checkBuyability(mint: string, taker = env.BUY_CHECK_TAKER): Promise<BuyCheck> {
  const account = await getMintAccount(mint).catch(() => {
    throw new Inconclusive("mint account unavailable");
  });
  const facts = parseMintFacts(account, Math.floor(Date.now() / 1000));

  let usdc = await order(USDC_MINT, mint, "1000000", taker);
  if (usdc.verdict.kind === "min_size") {
    // Exactly $1 can fall just under a market maker's $1 minimum: test a "$1" buy as $1.10.
    await wait(GAP_MS);
    usdc = await order(USDC_MINT, mint, MIN_SIZE_USDC_UNITS, taker);
  }
  let sim = null;
  if (usdc.verdict.kind === "route" && usdc.tx && !usdc.verdict.unfundedTaker) {
    const s = await simulateTransaction(usdc.tx).catch(() => {
      throw new Inconclusive("simulation unavailable");
    });
    sim = classifySimulation({ err: s.err, logs: s.logs }, facts);
  } else if (usdc.verdict.kind === "route" && usdc.verdict.unfundedTaker) {
    sim = { kind: "unfunded" as const, raw: "Jupiter: Insufficient funds (test wallet)" };
  }

  let sol: OrderVerdict | null = null;
  if (usdc.verdict.kind === "route" || usdc.verdict.kind === "market_closed") {
    await wait(GAP_MS);
    sol = (await order(SOL_MINT, mint, SOL_PROBE_LAMPORTS)).verdict;
  }
  const result = decideBuyStatus({ facts, usdc: usdc.verdict, sim, sol });
  if (result.status !== "buyable" || result.reason !== "ok") {
    // The raw reason is logged for diagnosis; people see BUY_REASON[reason].
    console.info(
      `[buy-check] ${mint} ${result.status} (${result.reason}: ${BUY_REASON[result.reason]}) raw=${result.raw ?? "-"}`,
    );
  }
  return result;
}

function ttlFor(c: BuyCheck) {
  if (c.marketClosed) return CLOSED_TTL_SECONDS;
  if (c.reason === "sim_failed" || c.reason === "ok_unsimulated") return FAILED_TTL_SECONDS;
  return TTL_SECONDS;
}

/**
 * One buy-check worker app-wide (Redis claim), for at most WORKER_MS per turn. Serverless instances
 * that aren't the worker return at once instead of holding their function open (Vercel bills that
 * time and stops it at 300 s); unchecked mints are queued again by the next request that sees them.
 */
const WORKER_MS = 90_000;

async function drain() {
  running = true;
  try {
    const cache = getCache();
    if (!(await cache.claim("buycheck:worker", WORKER_MS))) {
      queue.clear();
      return;
    }
    // Stop a little early so the claim has lapsed when the next worker asks for it.
    const stopAt = Date.now() + WORKER_MS - 10_000;
    while (queue.size) {
      const next = [...queue.values()].sort((a, b) => b.priority - a.priority)[0]!;
      queue.delete(next.mint);
      const have = await cache.get<Stored>(key(next.mint));
      if (have && !isStale(have)) continue;
      if (Date.now() > stopAt) {
        queue.set(next.mint, next); // handed to the next worker
        break;
      }
      if (!(await cache.claim(`buycheck:${next.mint}`, 60_000))) continue;
      try {
        const res = await checkBuyability(next.mint);
        retries.delete(next.mint);
        await cache.set(key(next.mint), { check: res, at: Date.now() } satisfies Stored, KEEP_SECONDS);
        await wait(GAP_MS);
      } catch (e) {
        if (!(e instanceof Inconclusive)) console.warn(`[buy-check] ${next.mint} error`, e);
        // Busy or unreachable: back off and try this mint again later, at lower priority.
        retries.set(next.mint, (retries.get(next.mint) ?? 0) + 1);
        if (retries.get(next.mint)! <= 3)
          queue.set(next.mint, { mint: next.mint, priority: next.priority - 1 });
        await wait(10_000);
      }
    }
  } finally {
    running = false;
  }
}
