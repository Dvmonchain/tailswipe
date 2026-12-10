import "server-only";
import { z } from "zod";
import { getCache } from "@/lib/cache";
import { cgGet, CoinGeckoError, msSinceRateLimited } from "@/lib/coingecko/client";
import { getTokenInfo, getTokensMulti } from "@/lib/coingecko/endpoints";
import { ENDPOINTS } from "@/lib/coingecko/registry";
import {
  getRwaDetail,
  peekRwaDetail,
  getRwaIssuers,
  getRwaMarkets,
  getRwaTickers,
  type RwaMarket,
} from "@/lib/coingecko/rwa";
import { num } from "@/lib/format";
import type { AssetClass } from "@/lib/assets/types";
import { earliestPoolDates } from "./listedSince";
import { enqueueTradable } from "./tradable";

/**
 * RWA resolver: builds the universe of tokenized stocks, ETFs, commodities and pre-IPO tokens,
 * keeps the Solana ones, and attaches Solana liquidity. Shared by every user; cached 6 hours.
 *
 * Cost per full build (Analyst plan): ~5 /rwas/markets pages, 1 issuers list, ~1,100 /rwas/{id}
 * details (the mapping token → asset → issuer → Solana mint; no batch endpoint exists for it),
 * ~5 /coins/markets pages, ~40 onchain multi calls, plus info/venues for liquid tokens.
 * Calls are paced to stay under ~360/min. Details go highest-volume first and the universe is
 * published in stages, so the first tabs fill within ~20 s while the long tail continues.
 */

export const PRE_IPO_ISSUERS = new Set([
  "republic-tokenized-pre-ipo-assets",
  "prestocks-ecosystem",
  "tessera-tokenized-pre-ipo-assets",
]);

export interface UniverseAsset {
  /** CoinGecko coin id of the token (e.g. "nvidia-xstock"), or "rwa:<id>" for an asset with no Solana token. */
  id: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  assetClass: AssetClass;
  rwaId: string;
  underlying: string;
  underlyingName: string;
  issuerId: string | null;
  issuerName: string | null;
  issuerRecognized: boolean;
  solanaMint: string | null;
  /** RWA-level (all tokenized versions) market data: the "market average" reference. */
  ref: { priceUsd: number | null; marketCapUsd: number | null; volume24hUsd: number | null };
  /** Token-level market data across all venues (from /coins/markets). */
  market: {
    priceUsd: number | null;
    marketCapUsd: number | null;
    fdvUsd: number | null;
    volume24hUsd: number | null;
    change1hPct: number | null;
    change24hPct: number | null;
    change7dPct: number | null;
    sparkline7d: number[] | null;
  };
  /** Solana onchain data (pools), null until fetched. */
  sol: { priceUsd: number | null; liquidityUsd: number; volume24hUsd: number } | null;
  holders: number | null;
  /** Token decimals from GeckoTerminal (paid plans); null when unknown. */
  decimals?: number | null;
  /** ISO date of the token's oldest Solana pool ("on Solana since"); null = no dated pool. */
  solanaSince?: string | null;
  mintAuthority: boolean | null;
  freezeAuthority: boolean | null;
  venueCount: number | null;
}

export interface Universe {
  builtAt: string;
  /** True while the long tail is still being resolved. */
  partial: boolean;
  stage: "assets" | "solana" | "details" | "complete";
  assets: UniverseAsset[];
  counts: { rwas: number; withSolana: number; solanaTokens: number; liquid: number };
}

const UNIVERSE_KEY = "rwa:universe:v1";
const TTL = 6 * 60 * 60;
const PAGE_LIMIT = 8; // ≤ 2,000 tokenized RWAs

// ---------------------------------------------------------------------------------------------
// Pacing: one shared gate for resolver calls. The first stage runs at ~5 calls/s, the long tail
// at ~2.5/s, leaving most of the plan's 500/min for users. After any 429 anywhere in the app,
// the resolver pauses 15 s so user-facing requests go first.
const FAST_GAP_MS = 200;
const SLOW_GAP_MS = 400;
const YIELD_MS = 15_000;
let gapMs = FAST_GAP_MS;
let nextSlot = 0;
async function paced<T>(fn: () => Promise<T>): Promise<T> {
  for (;;) {
    const since = msSinceRateLimited();
    if (since < YIELD_MS) await new Promise((r) => setTimeout(r, YIELD_MS - since));
    const now = Date.now();
    const at = Math.max(now, nextSlot);
    nextSlot = at + gapMs;
    if (at > now) await new Promise((r) => setTimeout(r, at - now));
    if (msSinceRateLimited() >= YIELD_MS) return fn();
  }
}

async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k]!);
      }
    }),
  );
  return out;
}

const imageOf = (img: RwaMarket["image"]) =>
  !img ? null : typeof img === "string" ? img : (img.small ?? img.large ?? img.thumb ?? null);

const CoinMarketSchema = z.object({
  id: z.string(),
  image: z.string().nullable().optional(),
  current_price: z.number().nullable().optional(),
  market_cap: z.number().nullable().optional(),
  fully_diluted_valuation: z.number().nullable().optional(),
  total_volume: z.number().nullable().optional(),
  price_change_percentage_1h_in_currency: z.number().nullable().optional(),
  price_change_percentage_24h_in_currency: z.number().nullable().optional(),
  price_change_percentage_7d_in_currency: z.number().nullable().optional(),
  sparkline_in_7d: z
    .object({ price: z.array(z.number().nullable()) })
    .nullable()
    .optional(),
});

function getCoinMarkets(ids: string[]) {
  const q = new URLSearchParams({
    vs_currency: "usd",
    ids: ids.join(","),
    per_page: "250",
    sparkline: "true",
    price_change_percentage: "1h,24h,7d",
  });
  return cgGet(`/coins/markets?${q}`, z.array(CoinMarketSchema), ENDPOINTS.coins_markets.ttlSeconds);
}

const emptyMarket = (): UniverseAsset["market"] => ({
  priceUsd: null,
  marketCapUsd: null,
  fdvUsd: null,
  volume24hUsd: null,
  change1hPct: null,
  change24hPct: null,
  change7dPct: null,
  sparkline7d: null,
});

function classify(assetType: RwaMarket["asset_type"], issuerId: string | null): AssetClass {
  if (issuerId && PRE_IPO_ISSUERS.has(issuerId)) return "pre_ipo";
  return assetType;
}

function countsOf(assets: UniverseAsset[], rwas: number): Universe["counts"] {
  const sol = assets.filter((a) => a.solanaMint);
  return {
    rwas,
    withSolana: new Set(sol.map((a) => a.rwaId)).size,
    solanaTokens: sol.length,
    liquid: sol.filter((a) => (a.sol?.liquidityUsd ?? 0) > 0).length,
  };
}

// ---------------------------------------------------------------------------------------------

let building: Promise<Universe> | null = null;
let latest: Universe | null = null;

/** One build at a time across serverless instances; matches Vercel's 300 s function limit. */
const BUILD_LOCK = "rwa:build";
const BUILD_LOCK_MS = 300_000;
/** While another instance builds, re-read its published progress at most this often. */
const REREAD_MS = 5_000;
let lastRead = 0;
let lockBusyUntil = 0;

const isStale = (u: Universe | null) => !u || u.partial || Date.now() - Date.parse(u.builtAt) > TTL * 1000;

/** The current universe (possibly partial), or null before the first stage has finished. */
export async function readUniverse(): Promise<Universe | null> {
  // A complete, fresh copy in memory is enough. Otherwise another instance may have published
  // newer progress to the shared cache: re-read it (throttled).
  if (latest && !isStale(latest)) return latest;
  if (building || Date.now() - lastRead < REREAD_MS) return latest;
  lastRead = Date.now();
  const cached = await getCache().get<Universe>(UNIVERSE_KEY);
  if (cached && (!latest || Date.parse(cached.builtAt) >= Date.parse(latest.builtAt))) latest = cached;
  return latest;
}

/**
 * Returns the cached universe and makes sure a build is running when it's missing, partial or
 * older than 6 hours. Never waits for the build: callers show a "Loading tokenized stocks…" state.
 */
export async function ensureUniverse(): Promise<Universe | null> {
  const u = await readUniverse();
  if (isStale(u) && !building && Date.now() >= lockBusyUntil) {
    // Another instance holds the build: use its published progress, ask again later.
    if (!(await getCache().claim(BUILD_LOCK, BUILD_LOCK_MS))) {
      lockBusyUntil = Date.now() + 30_000;
      return u;
    }
    building = buildUniverse()
      .catch((e) => {
        console.warn("[rwa] build failed:", e instanceof Error ? e.message : e);
        return latest ?? Promise.reject(e);
      })
      .finally(() => {
        building = null;
      });
  }
  return u;
}

/** The build in progress, if any: route handlers pass it to `after()` so it can finish on Vercel. */
export function currentBuild(): Promise<unknown> | null {
  return building;
}

/** For the admin refresh and tests: wait for a complete build. */
export async function rebuildUniverse(): Promise<Universe> {
  if (building) return building;
  building = buildUniverse().finally(() => {
    building = null;
  });
  return building;
}

async function publish(u: Universe) {
  latest = u;
  await getCache().set(UNIVERSE_KEY, u, u.partial ? 15 * 60 : TTL);
}

async function buildUniverse(): Promise<Universe> {
  const started = Date.now();

  // 1) Tokenized RWAs with market data, highest volume first.
  const markets: RwaMarket[] = [];
  for (let p = 1; p <= PAGE_LIMIT; p++) {
    const page = await paced(() => getRwaMarkets(p));
    markets.push(...page);
    if (page.length < 250) break;
  }
  markets.sort(
    (a, b) => (b.tokenized_market_data?.total_volume ?? 0) - (a.tokenized_market_data?.total_volume ?? 0),
  );
  const issuers = await paced(() => getRwaIssuers()).catch(() => []);
  const recognized = new Map(issuers.map((i) => [i.id, i.name]));

  const byId = new Map<string, UniverseAsset>();
  const solanaRwas = new Set<string>();

  let detailsDone = 0;
  const addDetail = async (m: RwaMarket) => {
    if (++detailsDone % 200 === 0) {
      console.info(
        `[rwa] details ${detailsDone}/${markets.length} (${((Date.now() - started) / 1000).toFixed(0)}s)`,
      );
    }
    // Already fetched by an earlier (cut-off) build: no call, no pacing slot.
    const d = ((await peekRwaDetail(m.id).catch(() => undefined)) ??
      (await paced(() => getRwaDetail(m.id)).catch((e) => {
        if (e instanceof CoinGeckoError && e.code === "RATE_LIMITED") throw e;
        return null;
      }))) as Awaited<ReturnType<typeof getRwaDetail>> | null;
    const md = m.tokenized_market_data;
    const ref = {
      priceUsd: md?.current_price ?? null,
      marketCapUsd: md?.market_cap ?? null,
      volume24hUsd: md?.total_volume ?? null,
    };
    const base = {
      rwaId: m.id,
      underlying: m.symbol.toUpperCase(),
      underlyingName: m.name,
      ref,
      market: emptyMarket(),
      sol: null,
      holders: null,
      mintAuthority: null,
      freezeAuthority: null,
      venueCount: null,
    };
    for (const t of d?.tokens ?? []) {
      const mint = t.platforms?.solana ?? null;
      if (!mint) continue;
      const issuerId = t.issuer_details?.id ?? null;
      solanaRwas.add(m.id);
      byId.set(t.id, {
        ...base,
        id: t.id,
        name: t.name,
        symbol: t.symbol.toUpperCase(),
        imageUrl: imageOf(m.image),
        assetClass: classify(m.asset_type, issuerId),
        issuerId,
        issuerName: (issuerId && recognized.get(issuerId)) ?? t.issuer_details?.name ?? null,
        issuerRecognized: Boolean(issuerId && recognized.has(issuerId)),
        solanaMint: mint,
      });
    }
    // Not on Solana: one view-only row per asset for Analyst mode.
    if (!solanaRwas.has(m.id)) {
      byId.set(`rwa:${m.id}`, {
        ...base,
        id: `rwa:${m.id}`,
        name: m.name,
        symbol: m.symbol.toUpperCase(),
        imageUrl: imageOf(m.image),
        assetClass: m.asset_type,
        issuerId: null,
        issuerName: null,
        issuerRecognized: false,
        solanaMint: null,
        market: {
          ...emptyMarket(),
          priceUsd: ref.priceUsd,
          marketCapUsd: ref.marketCapUsd,
          volume24hUsd: ref.volume24hUsd,
          change1hPct: md?.price_change_percentage_1h_in_currency ?? null,
          change24hPct: md?.price_change_percentage_24h_in_currency ?? null,
          change7dPct: md?.price_change_percentage_7d_in_currency ?? null,
          sparkline7d: md?.sparkline_in_7d?.price.filter((x): x is number => x !== null) ?? null,
        },
      });
    }
  };

  const enrichSolana = async (assets: UniverseAsset[]) => {
    const fresh = assets.filter((a) => a.solanaMint && !a.sol);
    // Token-level market data (all venues), 250 per call.
    for (let i = 0; i < fresh.length; i += 250) {
      const chunk = fresh.slice(i, i + 250);
      const rows = await paced(() => getCoinMarkets(chunk.map((a) => a.id))).catch(() => []);
      const map = new Map(rows.map((r) => [r.id, r]));
      for (const a of chunk) {
        const r = map.get(a.id);
        if (!r) continue;
        a.imageUrl = r.image ?? a.imageUrl;
        a.market = {
          priceUsd: r.current_price ?? null,
          marketCapUsd: r.market_cap ?? null,
          fdvUsd: r.fully_diluted_valuation ?? null,
          volume24hUsd: r.total_volume ?? null,
          change1hPct: r.price_change_percentage_1h_in_currency ?? null,
          change24hPct: r.price_change_percentage_24h_in_currency ?? null,
          change7dPct: r.price_change_percentage_7d_in_currency ?? null,
          sparkline7d: r.sparkline_in_7d?.price.filter((x): x is number => x !== null) ?? null,
        };
      }
    }
    // Solana onchain liquidity: 30 mints per call.
    {
      for (let i = 0; i < fresh.length; i += 30) {
        const chunk = fresh.slice(i, i + 30);
        // Same call, plus top pools: their creation dates say when each token arrived on Solana.
        const res = await paced(() =>
          getTokensMulti(
            chunk.map((a) => a.solanaMint!),
            { withPools: true },
          ),
        ).catch(() => null);
        const map = new Map((res?.data ?? []).map((d) => [d.attributes.address, d.attributes]));
        const since = earliestPoolDates(res);
        for (const a of chunk) {
          const at = map.get(a.solanaMint!);
          a.decimals = at?.decimals ?? null;
          a.solanaSince = since.get(a.solanaMint!) ?? null;
          a.sol = {
            priceUsd: num(at?.price_usd),
            liquidityUsd: num(at?.total_reserve_in_usd) ?? 0,
            volume24hUsd: num(at?.volume_usd?.h24) ?? 0,
          };
        }
      }
    }
    // Queue Jupiter route checks, most liquid first.
    enqueueTradable(
      fresh.map((a) => ({
        mint: a.solanaMint!,
        priority: (a.sol?.liquidityUsd ?? 0) + (a.market.volume24hUsd ?? 0) / 10,
      })),
    );
  };

  const snapshot = (stage: Universe["stage"], partial: boolean): Universe => {
    const assets = [...byId.values()];
    return {
      builtAt: new Date().toISOString(),
      partial,
      stage,
      assets,
      counts: countsOf(assets, markets.length),
    };
  };

  // 2) First stage: the top ~120 assets by volume, so the tabs fill fast.
  const FIRST = 60;
  gapMs = FAST_GAP_MS;
  await pool(markets.slice(0, FIRST), 6, addDetail);
  await enrichSolana([...byId.values()]);
  await publish(snapshot("assets", true));
  console.info(`[rwa] first stage: ${byId.size} rows in ${((Date.now() - started) / 1000).toFixed(1)}s`);

  // 3) The long tail, gently.
  gapMs = SLOW_GAP_MS;
  await pool(markets.slice(FIRST), 6, addDetail);
  await enrichSolana([...byId.values()]);
  await publish(snapshot("solana", true));

  // 4) Holders/authorities and venue counts for tokens people can actually trade.
  const liquid = [...byId.values()]
    .filter((a) => a.solanaMint && ((a.sol?.liquidityUsd ?? 0) > 0 || (a.market.volume24hUsd ?? 0) > 1_000))
    .sort((a, b) => (b.sol?.liquidityUsd ?? 0) - (a.sol?.liquidityUsd ?? 0))
    .slice(0, 400);
  // Stage 4 results are saved per token for the universe's lifetime, so a build cut off by
  // Vercel's 300 s limit resumes here instead of redoing ~400 paced calls.
  type Holders = Pick<UniverseAsset, "holders" | "mintAuthority" | "freezeAuthority">;
  const cache = getCache();
  await pool(liquid, 4, async (a) => {
    const savedKey = `rwa:holders:v1:${a.solanaMint}`;
    const saved = await cache.get<Holders>(savedKey);
    if (saved) {
      Object.assign(a, saved);
      return;
    }
    const info = await paced(() => getTokenInfo(a.solanaMint!)).catch(() => null);
    const at = info?.data.attributes;
    if (at) {
      a.holders = num(at.holders?.count) ?? null;
      a.mintAuthority =
        at.mint_authority == null ? null : String(at.mint_authority) === "yes" || at.mint_authority === true;
      a.freezeAuthority =
        at.freeze_authority == null
          ? null
          : String(at.freeze_authority) === "yes" || at.freeze_authority === true;
      const value: Holders = {
        holders: a.holders,
        mintAuthority: a.mintAuthority,
        freezeAuthority: a.freezeAuthority,
      };
      await cache.set(savedKey, value, TTL);
    }
  });
  {
    const venueByRwa = new Map<string, number>();
    const rwaIds = [...new Set(liquid.map((a) => a.rwaId))];
    await pool(rwaIds, 4, async (id) => {
      const savedKey = `rwa:venues:v1:${id}`;
      const saved = await cache.get<number>(savedKey);
      if (saved !== undefined) {
        venueByRwa.set(id, saved);
        return;
      }
      const t = await paced(() => getRwaTickers(id)).catch(() => null);
      if (t) {
        const n = new Set(t.tickers.map((x) => x.market?.identifier ?? x.market?.name ?? "")).size;
        venueByRwa.set(id, n);
        await cache.set(savedKey, n, TTL);
      }
    });
    for (const a of byId.values()) a.venueCount = venueByRwa.get(a.rwaId) ?? a.venueCount;
  }

  const done = snapshot("complete", false);
  await publish(done);
  console.info(
    `[rwa] complete: ${done.counts.solanaTokens} Solana tokens across ${done.counts.withSolana} assets in ${((Date.now() - started) / 1000).toFixed(0)}s`,
  );
  return done;
}
