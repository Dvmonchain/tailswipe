import "server-only";
import { getCache } from "@/lib/cache";
import { CoinGeckoError, msSinceRateLimited } from "@/lib/coingecko/client";
import { ENDPOINTS } from "@/lib/coingecko/registry";
import {
  getFreshPools,
  getNewPools,
  getSaferPools,
  getTokenInfo,
  getTrendingPools,
} from "@/lib/coingecko/endpoints";
import type { Included, Pool, PoolList, TokenInfo } from "@/lib/coingecko/schemas";
import { num } from "@/lib/format";
import { computeSafety, toTriState, type SafetyInput } from "@/lib/safety/score";
import { templateSummary } from "@/lib/summary/template";
import type { SummaryInput } from "@/lib/summary/types";
import { EXCLUDED_MINTS, EXCLUDED_SYMBOLS } from "./excluded";
import type { FeedCard, FeedSource } from "./types";

/** CoinGecko serves at most 10 pages of 20 pools for trending/new pools. */
export const MAX_PAGES = 10;
const INFO_CONCURRENCY = 10;
/** Max time a request waits on token-info lookups before answering with what's ready. */
const INFO_BUDGET_MS = 6_000;
/** Stale pages are served (and refreshed in the background) for up to this long. */
const STALE_MAX_SECONDS = 15 * 60;
/** An incomplete page (some infos still loading) is considered fresh only this long. */
const INCOMPLETE_FRESH_SECONDS = 5;

const fetchers: Record<FeedSource, (page: number) => Promise<PoolList>> = {
  trending: getTrendingPools,
  fresh: getFreshPools,
  fresh_raw: getNewPools,
  safer: getSaferPools,
};

const ttlFor: Record<FeedSource, number> = {
  trending: ENDPOINTS.trending_pools.ttlSeconds,
  fresh: ENDPOINTS.megafilter.ttlSeconds,
  fresh_raw: ENDPOINTS.new_pools.ttlSeconds,
  safer: ENDPOINTS.megafilter.ttlSeconds,
};

/** "solana_ABC…" → "ABC…" */
export const stripNetwork = (id: string | undefined | null) => (id ? id.replace(/^solana_/, "") : null);

export function ageHoursFrom(iso: string | null | undefined, now = Date.now()): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? Math.max(0, (now - t) / 3_600_000) : null;
}

/** Runs async work over items with a concurrency cap. `fn` must not throw. */
async function mapLimit<T>(
  items: T[],
  limit: number,
  fn: (t: T, idx: number) => Promise<void>,
): Promise<void> {
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      await fn(items[idx]!, idx);
    }
  });
  await Promise.all(workers);
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

type InfoResult =
  | { status: "ok"; info: TokenInfo }
  /** CoinGecko has no info for this token: genuinely unknown data. */
  | { status: "missing" }
  /** Still loading or failed: we don't show the card rather than show fake unknowns. */
  | { status: "pending" | "error" };

/**
 * Fetches token info for every mint, waiting at most `budgetMs`. Lookups that
 * haven't finished keep running and land in the shared cache for next time.
 */
async function fetchInfos(mints: string[], budgetMs: number): Promise<InfoResult[]> {
  const results: InfoResult[] = mints.map(() => ({ status: "pending" }));
  const all = mapLimit(mints, INFO_CONCURRENCY, async (mint, idx) => {
    try {
      results[idx] = { status: "ok", info: (await getTokenInfo(mint)).data.attributes };
    } catch (e) {
      const notFound = e instanceof CoinGeckoError && e.code === "NOT_FOUND";
      if (!notFound) console.warn("[feed] token info failed", (e as Error).message);
      results[idx] = notFound ? { status: "missing" } : { status: "error" };
    }
  });
  await Promise.race([all, sleep(budgetMs)]);
  return results.slice();
}

export interface Candidate {
  pool: Pool;
  mint: string;
  base: Included | undefined;
  quote: Included | undefined;
  dex: Included | undefined;
}

/** Step 1–2: dedupe by base mint, drop majors/stables. Pure, exported for tests. */
export function selectCandidates(list: PoolList): Candidate[] {
  const byId = new Map((list.included ?? []).map((x) => [x.id, x]));
  const seen = new Set<string>();
  const out: Candidate[] = [];
  for (const pool of list.data) {
    const baseId = pool.relationships?.base_token?.data?.id;
    const mint = stripNetwork(baseId);
    if (!mint || EXCLUDED_MINTS.has(mint) || seen.has(mint)) continue;
    const base = baseId ? byId.get(baseId) : undefined;
    if (EXCLUDED_SYMBOLS.has((base?.attributes.symbol ?? "").toUpperCase())) continue;
    seen.add(mint);
    out.push({
      pool,
      mint,
      base,
      quote: byId.get(pool.relationships?.quote_token?.data?.id ?? ""),
      dex: byId.get(pool.relationships?.dex?.data?.id ?? ""),
    });
  }
  return out;
}

/** Step 3–5: build the card from pool + token info. Pure, exported for tests. */
export function safetyInputFor(c: Candidate, info: TokenInfo | null, now = Date.now()): SafetyInput {
  const a = c.pool.attributes;
  const tx24 = a.transactions?.h24;
  const distribution = info?.holders?.distribution_percentage ?? null;
  return {
    gtScore: info?.gt_score ?? null,
    isHoneypot: toTriState(info?.is_honeypot),
    mintAuthority: toTriState(info?.mint_authority),
    freezeAuthority: toTriState(info?.freeze_authority),
    liquidityUsd: num(a.reserve_in_usd),
    ageHours: ageHoursFrom(a.pool_created_at, now),
    holderCount: info?.holders?.count ?? null,
    top10Pct: distribution ? num(distribution.top_10) : null,
    buys24h: tx24?.buys ?? null,
    sells24h: tx24?.sells ?? null,
    priceChange1hPct: num(a.price_change_percentage?.h1),
    priceChange24hPct: num(a.price_change_percentage?.h24),
    developerHoldingPct: num(info?.developer_holding_percentage),
    gtVerified: info?.gt_verified ?? false,
  };
}

export function buildCard(c: Candidate, info: TokenInfo | null, now = Date.now()): FeedCard {
  const a = c.pool.attributes;
  const ageHours = ageHoursFrom(a.pool_created_at, now);
  const safetyInput = safetyInputFor(c, info, now);
  const top10Pct = safetyInput.top10Pct;
  const safety = computeSafety(safetyInput);

  const symbol = info?.symbol ?? c.base?.attributes.symbol ?? "???";
  const name = info?.name ?? c.base?.attributes.name ?? symbol;
  const dex = c.dex?.attributes.name ?? null;

  const summaryInput: SummaryInput = {
    poolAddress: a.address,
    symbol,
    name,
    dex,
    ageHours,
    liquidityUsd: safetyInput.liquidityUsd,
    volume24hUsd: num(a.volume_usd?.h24),
    change1hPct: safetyInput.priceChange1hPct,
    change24hPct: num(a.price_change_percentage?.h24),
    holders: safetyInput.holderCount,
    level: safety.level,
    score: safety.score,
    topRisk: safety.reasonDetails.find((r) => r.tone === "bad" || r.tone === "warn")?.text ?? null,
    reasons: safety.reasons.slice(0, 5),
  };

  return {
    mint: c.mint,
    poolAddress: a.address,
    name,
    symbol,
    imageUrl: info?.image_url ?? c.base?.attributes.image_url ?? null,
    decimals: info?.decimals ?? c.base?.attributes.decimals ?? null,
    dex,
    quoteSymbol: c.quote?.attributes.symbol ?? null,
    priceUsd: num(a.base_token_price_usd),
    change1hPct: summaryInput.change1hPct,
    change24hPct: summaryInput.change24hPct,
    liquidityUsd: safetyInput.liquidityUsd,
    volume24hUsd: summaryInput.volume24hUsd,
    marketCapUsd: num(a.market_cap_usd),
    fdvUsd: num(a.fdv_usd),
    poolCreatedAt: a.pool_created_at ?? null,
    ageHours,
    holders: safetyInput.holderCount,
    top10Pct,
    buys24h: safetyInput.buys24h,
    sells24h: safetyInput.sells24h,
    gtVerified: info?.gt_verified ?? false,
    safety: {
      version: safety.version,
      score: safety.score,
      level: safety.level,
      confidence: safety.confidence,
      flags: safety.flags,
      reasons: safety.reasonDetails.slice(0, 5),
    },
    summary: templateSummary(summaryInput),
    summarySource: "template",
  };
}

/** Summary inputs are rebuilt from a card so /api/summary needs no extra fetches. */
export function summaryInputFromCard(card: FeedCard): SummaryInput {
  return {
    poolAddress: card.poolAddress,
    symbol: card.symbol,
    name: card.name,
    dex: card.dex,
    ageHours: card.ageHours,
    liquidityUsd: card.liquidityUsd,
    volume24hUsd: card.volume24hUsd,
    change1hPct: card.change1hPct,
    change24hPct: card.change24hPct,
    holders: card.holders,
    level: card.safety.level,
    score: card.safety.score,
    topRisk: card.safety.reasons.find((r) => r.tone === "bad" || r.tone === "warn")?.text ?? null,
    reasons: card.safety.reasons.map((r) => r.text),
  };
}

export interface CachedPage {
  cards: FeedCard[];
  /** True if CoinGecko returned pools for this page (so later pages may exist). */
  upstreamHadPools: boolean;
  builtAt: number;
  /** False if some token infos were still loading when the page was built. */
  complete: boolean;
}

const CARD_TTL_SECONDS = 15 * 60;
const cardKey = (pool: string) => `card:${pool}`;

/** A card built recently by any feed page, or null. */
export function getCachedCard(pool: string): Promise<FeedCard | null | undefined> {
  return getCache().get<FeedCard>(cardKey(pool));
}

/** Store a single card (used by the token page when it builds one). */
export function cacheCard(card: FeedCard) {
  return getCache().set(cardKey(card.poolAddress), card, CARD_TTL_SECONDS);
}

const rebuilding = new Map<string, Promise<CachedPage>>();

async function buildPage(mode: FeedSource, page: number): Promise<CachedPage> {
  const list = await fetchers[mode](page);
  const candidates = selectCandidates(list);
  const infos = await fetchInfos(
    candidates.map((c) => c.mint),
    INFO_BUDGET_MS,
  );
  const now = Date.now();
  const cards: FeedCard[] = [];
  candidates.forEach((c, i) => {
    const r = infos[i]!;
    if (r.status === "ok") cards.push(buildCard(c, r.info, now));
    else if (r.status === "missing") cards.push(buildCard(c, null, now));
  });
  const complete = infos.every((r) => r.status === "ok" || r.status === "missing");
  const built: CachedPage = { cards, upstreamHadPools: list.data.length > 0, builtAt: now, complete };
  await getCache().set(`feed:${mode}:${page}`, built, STALE_MAX_SECONDS);
  // Individual cards are kept so /api/summary and the token page can reuse them.
  await Promise.all(cards.map((c) => getCache().set(cardKey(c.poolAddress), c, CARD_TTL_SECONDS)));
  return built;
}

function rebuild(mode: FeedSource, page: number): Promise<CachedPage> {
  const key = `${mode}:${page}`;
  const existing = rebuilding.get(key);
  if (existing) return existing;
  const p = buildPage(mode, page).finally(() => rebuilding.delete(key));
  rebuilding.set(key, p);
  return p;
}

/** Hands background work to the platform (e.g. Next's `after`) so it isn't cut off. */
export type Scheduler = (work: Promise<unknown>) => void;
const fireAndForget: Scheduler = (w) => void w.catch(() => {});

/**
 * Full pipeline for one page, with stale-while-revalidate. The enriched page
 * is shared by every user: CoinGecko sees one pool-list call per page per TTL,
 * plus token-info calls that are themselves cached for 10 minutes.
 */
export async function getEnrichedPage(
  mode: FeedSource,
  page: number,
  schedule: Scheduler = fireAndForget,
): Promise<CachedPage> {
  const hit = await getCache().get<CachedPage>(`feed:${mode}:${page}`);
  if (hit) {
    const ageSeconds = (Date.now() - hit.builtAt) / 1000;
    const freshFor = hit.complete ? ttlFor[mode] : INCOMPLETE_FRESH_SECONDS;
    if (ageSeconds > freshFor) schedule(rebuild(mode, page));
    return hit;
  }
  return rebuild(mode, page);
}

/** Warms a page in the background (used to prefetch the next page). */
export function prefetchPage(mode: FeedSource, page: number, schedule: Scheduler = fireAndForget) {
  if (page > MAX_PAGES) return;
  schedule(
    getCache()
      .get<CachedPage>(`feed:${mode}:${page}`)
      .then((hit) => (hit ? undefined : rebuild(mode, page))),
  );
}

/** A cached page without fetching anything (null if it isn't built yet). */
export async function peekPage(mode: FeedSource, page: number): Promise<CachedPage | null> {
  return (await getCache().get<CachedPage>(`feed:${mode}:${page}`)) ?? null;
}

let warming = false;
/** Deep warm-up pace: one page (≈ 20 calls, mostly cached token infos) every few seconds. */
const WARM_GAP_MS = 5_000;
/** After a 429, background work waits this long so user requests go first. */
const WARM_YIELD_MS = 15_000;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Builds missing or stale pages one at a time, so a deep warm-up never bursts against CoinGecko's
 * rate limit. Stops at the first page with no upstream pools. One warm-up at a time per process.
 */
export function warmPagesInOrder(
  pages: readonly [FeedSource, number][],
  schedule: Scheduler = fireAndForget,
) {
  if (warming || !pages.length) return;
  warming = true;
  const ended = new Set<FeedSource>();
  schedule(
    (async () => {
      for (const [mode, page] of pages) {
        if (ended.has(mode) || page > MAX_PAGES) continue;
        const hit = await peekPage(mode, page);
        const stale =
          hit && (Date.now() - hit.builtAt) / 1000 > (hit.complete ? ttlFor[mode] : INCOMPLETE_FRESH_SECONDS);
        if (hit && !stale) {
          if (!hit.upstreamHadPools) ended.add(mode);
          continue;
        }
        const since = msSinceRateLimited();
        if (since < WARM_YIELD_MS) await pause(WARM_YIELD_MS - since);
        const built = await rebuild(mode, page).catch(() => null);
        if (built && !built.upstreamHadPools) ended.add(mode);
        await pause(WARM_GAP_MS);
      }
    })().finally(() => {
      warming = false;
    }),
  );
}
