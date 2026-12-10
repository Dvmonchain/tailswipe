import "server-only";
import { z } from "zod";
import { cgGet, cgPeek } from "./client";
import { ENDPOINTS } from "./registry";

/**
 * Real-world-asset endpoints. Samples: docs/samples/rwa_*.json (8 Dec 2026).
 * Schemas are lenient on optional numbers (CoinGecko sends null for thin assets).
 */

const n = z.number().nullable().optional();
const enc = encodeURIComponent;

export const RwaAssetTypeSchema = z.enum(["stock", "etf", "commodity"]);

const TokenizedMarketSchema = z.object({
  current_price: n,
  market_cap: n,
  total_volume: n,
  price_change_percentage_24h: n,
  price_change_percentage_1h_in_currency: n,
  price_change_percentage_24h_in_currency: n,
  price_change_percentage_7d_in_currency: n,
  sparkline_in_7d: z
    .object({ price: z.array(z.number().nullable()) })
    .nullable()
    .optional(),
  last_updated: z.string().nullable().optional(),
});

const ImageSchema = z.union([
  z.string(),
  z.object({ thumb: z.string().optional(), small: z.string().optional(), large: z.string().optional() }),
]);

export const RwaMarketSchema = z.object({
  id: z.string(),
  symbol: z.string(),
  name: z.string(),
  asset_type: RwaAssetTypeSchema,
  image: ImageSchema.nullable().optional(),
  tokenized_market_data: TokenizedMarketSchema.nullable().optional(),
});
export type RwaMarket = z.infer<typeof RwaMarketSchema>;

export const RwaTokenSchema = z.object({
  id: z.string(),
  symbol: z.string(),
  name: z.string(),
  platforms: z.record(z.string(), z.string().nullable()).nullable().optional(),
  issuer_details: z.object({ id: z.string(), name: z.string() }).nullable().optional(),
});
export type RwaToken = z.infer<typeof RwaTokenSchema>;

export const RwaDetailSchema = RwaMarketSchema.extend({
  web_slug: z.string().nullable().optional(),
  tokens: z.array(RwaTokenSchema).nullable().optional(),
});
export type RwaDetail = z.infer<typeof RwaDetailSchema>;

export const RwaIssuerSchema = z.object({ id: z.string(), name: z.string() });

const TickerSchema = z.object({
  base: z.string().nullable().optional(),
  target: z.string().nullable().optional(),
  market: z
    .object({ name: z.string().nullable().optional(), identifier: z.string().nullable().optional() })
    .nullable()
    .optional(),
  last: n,
  converted_last: z.record(z.string(), z.number().nullable()).nullable().optional(),
  converted_volume: z.record(z.string(), z.number().nullable()).nullable().optional(),
  bid_ask_spread_percentage: n,
  trade_url: z.string().nullable().optional(),
  coin_id: z.string().nullable().optional(),
  is_anomaly: z.boolean().nullable().optional(),
  is_stale: z.boolean().nullable().optional(),
});
export const RwaTickersSchema = z.object({ name: z.string().optional(), tickers: z.array(TickerSchema) });
export type RwaTicker = z.infer<typeof TickerSchema>;

const Series = z.array(z.tuple([z.number(), z.number().nullable()]));
export const RwaChartSchema = z.object({
  tokenized_prices: Series,
  tokenized_market_caps: Series.optional(),
  tokenized_total_volumes: Series.optional(),
});

/** Tokenized RWAs with market data, one page (≤ 250). */
export function getRwaMarkets(page: number, perPage = 250) {
  const q = new URLSearchParams({
    per_page: String(perPage),
    page: String(page),
    sparkline: "true",
    price_change_percentage: "1h,24h,7d",
  });
  return cgGet(`/rwas/markets?${q}`, z.array(RwaMarketSchema), ENDPOINTS.rwa_markets.ttlSeconds);
}

/** One RWA with its tokens (issuer + per-chain addresses). */
const rwaDetailPath = (id: string) =>
  `/rwas/${enc(id)}?tokens=true&tokenized_market_data=true&sparkline=true`;

export function getRwaDetail(id: string) {
  return cgGet(rwaDetailPath(id), RwaDetailSchema, ENDPOINTS.rwa_detail.ttlSeconds);
}

/** The cached detail, if any: lets a restarted universe build skip what it already fetched. */
export function peekRwaDetail(id: string) {
  return cgPeek<z.infer<typeof RwaDetailSchema>>(rwaDetailPath(id));
}

export function getRwaIssuers() {
  return cgGet(`/rwas/issuers/list`, z.array(RwaIssuerSchema), ENDPOINTS.rwa_issuers.ttlSeconds);
}

/** Paid plans only. Venues where the RWA's tokens trade (100 per page). */
export function getRwaTickers(id: string, page = 1) {
  return cgGet(
    `/rwas/${enc(id)}/tickers?page=${page}&order=volume_desc&dex_pair_format=symbol`,
    RwaTickersSchema,
    ENDPOINTS.rwa_tickers.ttlSeconds,
  );
}

const CoinChartSchema = z.object({ prices: Series });

/** Price history of one token (e.g. "tesla-xstock").  */
export function getCoinChart(id: string, days: string) {
  return cgGet(
    `/coins/${enc(id)}/market_chart?vs_currency=usd&days=${enc(days)}`,
    CoinChartSchema,
    ENDPOINTS.coin_market_chart.ttlSeconds,
  );
}

/** Paid plans only. Aggregated tokenized price history. */
export function getRwaChart(id: string, days: string) {
  return cgGet(
    `/rwas/${enc(id)}/market_chart?days=${enc(days)}`,
    RwaChartSchema,
    ENDPOINTS.rwa_market_chart.ttlSeconds,
  );
}
