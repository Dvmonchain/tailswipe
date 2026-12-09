import "server-only";
import { z } from "zod";
import { cgGet } from "@/lib/coingecko/client";
import { ENDPOINTS } from "@/lib/coingecko/registry";
import {
  groupCategories,
  SUSPECT_CHANGE_PCT,
  weightedChange,
  type HeatCell,
  type HeatGroup,
} from "./categories";

const CoinsSchema = z.array(
  z.object({
    market_cap: z.number().nullable().optional(),
    market_cap_change_24h: z.number().nullable().optional(),
  }),
);

/** Recompute a category's 24h change from its top 250 coins (1 call, cached like the screener). */
async function fromCoins(cell: HeatCell): Promise<HeatCell> {
  const coins = await cgGet(
    `/coins/markets?vs_currency=usd&category=${encodeURIComponent(cell.id)}&order=market_cap_desc&per_page=250&page=1`,
    CoinsSchema,
    ENDPOINTS.coins_markets.ttlSeconds,
  ).catch(() => null);
  const v = coins ? weightedChange(coins) : null;
  return v === null
    ? { ...cell, change24hPct: null, changeSource: "coins" }
    : { ...cell, change24hPct: v, changeSource: "coins" };
}

const CategoriesSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    market_cap: z.number().nullable().optional(),
    market_cap_change_24h: z.number().nullable().optional(),
    volume_24h: z.number().nullable().optional(),
    top_3_coins_id: z.array(z.string()).nullable().optional(),
  }),
);

export interface Heatmap {
  group: HeatGroup;
  cells: HeatCell[];
  generatedAt: string;
}

/** /coins/categories (cached 10 min, shared by all users), grouped for the heatmap. */
export async function getHeatmap(group: HeatGroup): Promise<Heatmap> {
  const list = await cgGet(
    "/coins/categories?order=market_cap_desc",
    CategoriesSchema,
    ENDPOINTS.coins_categories.ttlSeconds,
  );
  const cells = await Promise.all(
    groupCategories(list, group).map((c) =>
      c.change24hPct !== null && Math.abs(c.change24hPct) > SUSPECT_CHANGE_PCT ? fromCoins(c) : c,
    ),
  );
  return { group, cells, generatedAt: new Date().toISOString() };
}
