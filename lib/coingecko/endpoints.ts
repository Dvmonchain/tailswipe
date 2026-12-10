import "server-only";
import { cgGet } from "./client";
import { ENDPOINTS } from "./registry";
import {
  ExchangeRatesSchema,
  OhlcvSchema,
  PoolDetailSchema,
  PoolListSchema,
  SimpleTokenPriceSchema,
  TokenInfoSchema,
  TokensMultiSchema,
  TopHoldersSchema,
  WalletPnlSchema,
} from "./schemas";

export const SOL_MINT = "So11111111111111111111111111111111111111112";
const NET = "/onchain/networks/solana";
const INCLUDE = "include=base_token,quote_token,dex";
const enc = encodeURIComponent;

export function getTrendingPools(page = 1) {
  return cgGet(
    `${NET}/trending_pools?${INCLUDE}&page=${page}`,
    PoolListSchema,
    ENDPOINTS.trending_pools.ttlSeconds,
  );
}

export function getNewPools(page = 1) {
  return cgGet(`${NET}/new_pools?${INCLUDE}&page=${page}`, PoolListSchema, ENDPOINTS.new_pools.ttlSeconds);
}

/**
 * "Fresh" (default view): pools 2–72h old that already have real liquidity and
 * trading. Raw /new_pools is minutes-old and nearly always red (see DECISIONS D13).
 */
export function getFreshPools(page = 1) {
  const q = new URLSearchParams({
    networks: "solana",
    include: "base_token,quote_token,dex",
    sort: "h6_trending",
    pool_created_hour_min: "2",
    pool_created_hour_max: "72",
    reserve_in_usd_min: "20000",
    tx_count_min: "200",
    tx_count_duration: "24h",
    page: String(page),
  });
  return cgGet(`/onchain/pools/megafilter?${q}`, PoolListSchema, ENDPOINTS.megafilter.ttlSeconds);
}

/** "Safer picks": decent liquidity, volume and age, GT score ≥ 75 (see DECISIONS D7). */
export function getSaferPools(page = 1) {
  const q = new URLSearchParams({
    networks: "solana",
    include: "base_token,quote_token,dex",
    sort: "h24_trending",
    reserve_in_usd_min: "100000",
    h24_volume_usd_min: "50000",
    pool_created_hour_min: "72",
    checks: "good_gt_score",
    page: String(page),
  });
  return cgGet(`/onchain/pools/megafilter?${q}`, PoolListSchema, ENDPOINTS.megafilter.ttlSeconds);
}

/** Free-text pool search on Solana (name, symbol or address). Sample: docs/samples/search_pools.json */
export function searchPools(query: string) {
  const q = new URLSearchParams({
    query,
    network: "solana",
    include: "base_token,quote_token,dex",
    page: "1",
  });
  return cgGet(`/onchain/search/pools?${q}`, PoolListSchema, ENDPOINTS.search_pools.ttlSeconds);
}

export function getTokenInfo(mint: string) {
  return cgGet(`${NET}/tokens/${enc(mint)}/info`, TokenInfoSchema, ENDPOINTS.token_info.ttlSeconds);
}

/**
 * Up to 30 mints per call (CoinGecko limit for network multi). `withPools` also returns each
 * token's top pools (same call), whose `pool_created_at` dates when it arrived on Solana.
 */
export function getTokensMulti(mints: string[], opts: { withPools?: boolean } = {}) {
  const list = [...new Set(mints)].slice(0, 30).map(enc).join(",");
  const qs = opts.withPools ? "?include=top_pools" : "";
  return cgGet(`${NET}/tokens/multi/${list}${qs}`, TokensMultiSchema, ENDPOINTS.tokens_multi.ttlSeconds);
}

export function getPool(pool: string) {
  return cgGet(`${NET}/pools/${enc(pool)}?${INCLUDE}`, PoolDetailSchema, ENDPOINTS.pool_detail.ttlSeconds);
}

export type OhlcvTimeframe = "minute" | "hour" | "day";
export function getOhlcv(pool: string, timeframe: OhlcvTimeframe, aggregate: number, limit: number) {
  return cgGet(
    `${NET}/pools/${enc(pool)}/ohlcv/${timeframe}?aggregate=${aggregate}&limit=${limit}`,
    OhlcvSchema,
    ENDPOINTS.ohlcv.ttlSeconds,
  );
}

export function getTopHolders(mint: string, count = 20) {
  return cgGet(
    `${NET}/tokens/${enc(mint)}/top_holders?holders=${count}`,
    TopHoldersSchema,
    ENDPOINTS.top_holders.ttlSeconds,
  );
}

export function getWalletPnl(address: string) {
  return cgGet(
    `/onchain/wallets/${enc(address)}/pnl?networks=solana&per_page=100`,
    WalletPnlSchema,
    ENDPOINTS.wallet_pnl.ttlSeconds,
  );
}

export function getSolPrice() {
  return cgGet(
    `/onchain/simple/networks/solana/token_price/${SOL_MINT}?include_24hr_price_change=true`,
    SimpleTokenPriceSchema,
    ENDPOINTS.sol_price.ttlSeconds,
  );
}

export function getExchangeRates() {
  return cgGet(`/exchange_rates`, ExchangeRatesSchema, ENDPOINTS.exchange_rates.ttlSeconds);
}
