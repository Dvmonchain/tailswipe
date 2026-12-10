import { z } from "zod";
import { BUY_REASON, BuyStatusSchema, PayWithSchema, type BuyReason } from "@/lib/rwa/buyStatus";

/**
 * Normalised asset layer shared by Swipe and Analyst modes.
 * - Memes are identified by their Solana mint.
 * - RWA tokens are identified by their CoinGecko coin id (e.g. "nvidia-xstock"); each one belongs
 *   to an RWA (the underlying, e.g. "nvidia") and has an issuer.
 * All prices are USD; the client converts to the user's currency.
 */

export const ASSET_CLASSES = ["meme", "stock", "etf", "commodity", "pre_ipo", "other"] as const;
export const AssetClassSchema = z.enum(ASSET_CLASSES);
export type AssetClass = z.infer<typeof AssetClassSchema>;

/** Tabs in the switcher ("all" is not an asset class). */
export const ASSET_TABS = ["all", "meme", "stock", "etf", "commodity", "pre_ipo"] as const;
export const AssetTabSchema = z.enum(ASSET_TABS);
export type AssetTab = z.infer<typeof AssetTabSchema>;

export const ASSET_TAB_LABEL: Record<AssetTab, string> = {
  all: "All",
  meme: "Memes & Long Tail",
  stock: "Stocks",
  etf: "ETFs",
  commodity: "Commodities",
  pre_ipo: "Pre-IPO",
};

export const isRwaClass = (c: AssetClass) =>
  c === "stock" || c === "etf" || c === "commodity" || c === "pre_ipo";

/**
 * Jupiter $1 route check: true/false once checked, "pending" while queued, "market_closed" when
 * Jupiter only fills it during US market hours (e.g. "Trading is not available outside of market hours").
 */
export const TradableSchema = z.union([z.boolean(), z.literal("pending"), z.literal("market_closed")]);
export type Tradable = z.infer<typeof TradableSchema>;

const ReasonSchema = z.object({
  text: z.string(),
  tone: z.enum(["good", "warn", "bad", "info"]),
  priority: z.number(),
});

export const ScoreSchema = z.object({
  /** "safety" for memes (v1 engine), "quality" for RWAs. */
  kind: z.enum(["safety", "quality"]),
  version: z.string(),
  score: z.number(),
  level: z.enum(["green", "yellow", "red"]),
  flags: z.array(z.string()),
  reasons: z.array(ReasonSchema),
});
export type AssetScore = z.infer<typeof ScoreSchema>;

/** RWA-only facts, attached to rows, cards and details. */
export const RwaInfoSchema = z.object({
  rwaId: z.string(),
  /** Underlying ticker, e.g. "NVDA", "XAU". */
  underlying: z.string(),
  underlyingName: z.string(),
  issuerId: z.string().nullable(),
  issuerName: z.string().nullable(),
  issuerRecognized: z.boolean(),
  /** The full CoinGecko name; `name` drops the issuer suffix the badge already shows. */
  fullName: z.string().nullable().default(null),
  /** CoinGecko RWA price: average across tokenized versions (not the underlying's spot price). */
  referencePriceUsd: z.number().nullable(),
  /** Signed premium (+) / discount (−) vs. that market average, in %. */
  trackingPct: z.number().nullable(),
  venueCount: z.number().nullable(),
  mintAuthority: z.boolean().nullable(),
  freezeAuthority: z.boolean().nullable(),
});
export type RwaInfo = z.infer<typeof RwaInfoSchema>;

/** One screener row (Analyst mode). */
export const AssetRowSchema = z.object({
  id: z.string(),
  assetClass: AssetClassSchema,
  name: z.string(),
  symbol: z.string(),
  imageUrl: z.string().nullable(),
  /** null = not on Solana: Analyst view-only, never in the swipe feed. */
  solanaMint: z.string().nullable(),
  decimals: z.number().nullable(),
  priceUsd: z.number().nullable(),
  change1hPct: z.number().nullable(),
  change24hPct: z.number().nullable(),
  change7dPct: z.number().nullable(),
  marketCapUsd: z.number().nullable(),
  fdvUsd: z.number().nullable(),
  volume24hUsd: z.number().nullable(),
  /** Solana onchain liquidity (sum of pool reserves), USD. */
  solanaLiquidityUsd: z.number().nullable(),
  holders: z.number().nullable(),
  sparkline7d: z.array(z.number()).nullable(),
  score: ScoreSchema.nullable(),
  tradable: TradableSchema,
  /** How Jupiter fills it: public pools, or JupiterZ market makers (RFQ). */
  via: z.enum(["pool", "rfq"]).nullable(),
  /** Can it be bought on Solana for $1 right now (Jupiter route + simulated transaction)? */
  // Defaults keep rows saved before this field existed (compare list, watchlist) valid.
  buyStatus: BuyStatusSchema.default("checking"),
  buyReason: z.enum(Object.keys(BUY_REASON) as [BuyReason, ...BuyReason[]]).default("checking"),
  /** Ways to pay that Jupiter routes: USDC first (Ondo tokens are USDC-only). */
  payWith: PayWithSchema.default([]),
  /** Token-2022 scaled UI multiplier (xStocks): shown amount = raw amount × multiplier. */
  uiMultiplier: z.number().default(1),
  /** Token-2022 transfer fee in basis points (0 = none). */
  transferFeeBps: z.number().default(0),
  /** Restricted assets: the issuer's official site, from CoinGecko's coin data (never guessed). */
  issuerSiteUrl: z.string().nullable().default(null),
  /** ISO date it arrived on Solana: oldest pool (tokenized assets) or its pool's creation (memes). */
  solanaSince: z.string().nullable().default(null),
  rwa: RwaInfoSchema.nullable(),
  /** Memes: the pool the row was read from (links to /token/[mint]?pool=). */
  poolAddress: z.string().nullable().optional(),
});
export type AssetRow = z.infer<typeof AssetRowSchema>;

/** Distinguishes Solana mints (base58, 32–44 chars) from CoinGecko coin ids (lowercase, dashes). */
export function isSolanaMint(id: string) {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(id);
}

/** CoinGecko coin / RWA ids: lowercase letters, digits, dashes, dots and underscores. */
export const CoinIdSchema = z.string().regex(/^[a-z0-9][a-z0-9._-]{0,99}$/);
