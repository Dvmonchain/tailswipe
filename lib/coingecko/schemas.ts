import { z } from "zod";

/**
 * zod schemas for the CoinGecko onchain responses we use. Built from real
 * samples in docs/samples/. Schemas are permissive: they validate the fields
 * we read and pass through the rest, so a new upstream field never breaks us.
 * Numeric strings stay strings here; parse with `num()` from lib/format.
 */

const numStr = z.union([z.string(), z.number()]).nullable().optional();

const timeframes = z
  .object({
    m5: numStr,
    m15: numStr,
    m30: numStr,
    h1: numStr,
    h6: numStr,
    h24: numStr,
  })
  .partial()
  .passthrough();

const txBucket = z
  .object({
    buys: z.number().nullable().optional(),
    sells: z.number().nullable().optional(),
    buyers: z.number().nullable().optional(),
    sellers: z.number().nullable().optional(),
  })
  .passthrough();

const relRef = z
  .object({ data: z.object({ id: z.string(), type: z.string() }).nullable().optional() })
  .optional();

export const PoolSchema = z.object({
  id: z.string(),
  type: z.string(),
  attributes: z
    .object({
      address: z.string(),
      name: z.string().nullable().optional(),
      pool_created_at: z.string().nullable().optional(),
      base_token_price_usd: numStr,
      quote_token_price_usd: numStr,
      fdv_usd: numStr,
      market_cap_usd: numStr,
      reserve_in_usd: numStr,
      price_change_percentage: timeframes.optional(),
      volume_usd: timeframes.optional(),
      transactions: z.record(z.string(), txBucket).optional(),
    })
    .passthrough(),
  relationships: z
    .object({
      base_token: relRef,
      quote_token: relRef,
      dex: relRef,
    })
    .passthrough()
    .optional(),
});
export type Pool = z.infer<typeof PoolSchema>;

export const IncludedSchema = z.object({
  id: z.string(),
  type: z.string(),
  attributes: z
    .object({
      address: z.string().optional(),
      name: z.string().nullable().optional(),
      symbol: z.string().nullable().optional(),
      decimals: z.number().nullable().optional(),
      image_url: z.string().nullable().optional(),
      coingecko_coin_id: z.string().nullable().optional(),
    })
    .passthrough(),
});
export type Included = z.infer<typeof IncludedSchema>;

export const PoolListSchema = z.object({
  data: z.array(PoolSchema),
  included: z.array(IncludedSchema).optional(),
});
export type PoolList = z.infer<typeof PoolListSchema>;

export const PoolDetailSchema = z.object({
  data: PoolSchema,
  included: z.array(IncludedSchema).optional(),
});

const triStateRaw = z.union([z.string(), z.boolean()]).nullable().optional();

export const TokenInfoSchema = z.object({
  data: z.object({
    id: z.string(),
    type: z.string(),
    attributes: z
      .object({
        address: z.string(),
        name: z.string().nullable().optional(),
        symbol: z.string().nullable().optional(),
        decimals: z.number().nullable().optional(),
        image_url: z.string().nullable().optional(),
        coingecko_coin_id: z.string().nullable().optional(),
        websites: z.array(z.string()).nullable().optional(),
        twitter_handle: z.string().nullable().optional(),
        telegram_handle: z.string().nullable().optional(),
        discord_url: z.string().nullable().optional(),
        description: z.string().nullable().optional(),
        gt_score: z.number().nullable().optional(),
        gt_score_details: z
          .object({
            pool: z.number().nullable().optional(),
            transaction: z.number().nullable().optional(),
            creation: z.number().nullable().optional(),
            info: z.number().nullable().optional(),
            holders: z.number().nullable().optional(),
          })
          .partial()
          .nullable()
          .optional(),
        gt_verified: z.boolean().nullable().optional(),
        categories: z.array(z.string()).nullable().optional(),
        holders: z
          .object({
            count: z.number().nullable().optional(),
            distribution_percentage: z.record(z.string(), numStr).nullable().optional(),
            last_updated: z.string().nullable().optional(),
          })
          .nullable()
          .optional(),
        mint_authority: triStateRaw,
        freeze_authority: triStateRaw,
        is_honeypot: triStateRaw,
        developer_holding_percentage: numStr,
      })
      .passthrough(),
  }),
});
export type TokenInfo = z.infer<typeof TokenInfoSchema>["data"]["attributes"];

export const TokensMultiSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      attributes: z
        .object({
          address: z.string(),
          name: z.string().nullable().optional(),
          symbol: z.string().nullable().optional(),
          decimals: z.number().nullable().optional(),
          image_url: z.string().nullable().optional(),
          price_usd: numStr,
          fdv_usd: numStr,
          market_cap_usd: numStr,
          total_reserve_in_usd: numStr,
          volume_usd: timeframes.optional(),
        })
        .passthrough(),
      relationships: z
        .object({ top_pools: z.object({ data: z.array(z.object({ id: z.string() })) }).optional() })
        .passthrough()
        .optional(),
    }),
  ),
  /** With include=top_pools: the pools referenced by each token's relationships. */
  included: z
    .array(
      z.object({
        id: z.string(),
        type: z.string(),
        attributes: z.object({ pool_created_at: z.string().nullable().optional() }).passthrough(),
      }),
    )
    .optional(),
});

export const TopHoldersSchema = z.object({
  data: z.object({
    attributes: z
      .object({
        last_updated_at: z.string().nullable().optional(),
        holders: z.array(
          z
            .object({
              rank: z.number(),
              address: z.string(),
              label: z.string().nullable().optional(),
              amount: numStr,
              percentage: numStr,
              value: numStr,
            })
            .passthrough(),
        ),
      })
      .passthrough(),
  }),
});

export const OhlcvSchema = z.object({
  data: z.object({
    attributes: z.object({
      ohlcv_list: z.array(z.array(z.number())),
    }),
  }),
});

export const WalletPnlSchema = z.object({
  data: z.object({
    attributes: z
      .object({
        wallet_address: z.string(),
        total_realized_pnl_usd: numStr,
        total_unrealized_pnl_usd: numStr,
        total_tokens: z.number().nullable().optional(),
        token_stats: z.array(
          z
            .object({
              network: z.string(),
              address: z.string(),
              name: z.string().nullable().optional(),
              symbol: z.string().nullable().optional(),
              decimals: z.number().nullable().optional(),
              realized_pnl_usd: numStr,
              unrealized_pnl_usd: numStr,
              average_buy_price_usd: numStr,
              total_buy_usd: numStr,
              total_sell_usd: numStr,
            })
            .passthrough(),
        ),
      })
      .passthrough(),
  }),
});

export const SimpleTokenPriceSchema = z.object({
  data: z.object({
    attributes: z.object({
      token_prices: z.record(z.string(), numStr),
      h24_price_change_percentage: z.record(z.string(), numStr).nullable().optional(),
    }),
  }),
});

export const ExchangeRatesSchema = z.object({
  rates: z.record(
    z.string(),
    z.object({ name: z.string(), unit: z.string(), value: z.number(), type: z.string() }),
  ),
});
