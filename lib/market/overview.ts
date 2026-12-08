import "server-only";
import { z } from "zod";
import { cgGet, hasPaidPlan } from "@/lib/coingecko/client";
import { ENDPOINTS } from "@/lib/coingecko/registry";
import { readUniverse } from "@/lib/rwa/resolver";

/**
 * Analyst market strip. All numbers from CoinGecko:
 * - /global: total crypto market cap, 24h change, 24h volume, fear & greed (latest). Demo + Pro.
 * - /global/decentralized_finance_defi: DeFi market cap. Demo + Pro.
 * - /global/market_cap_chart (7 days): market-cap trend line. Pro only.
 * - Tokenized stocks / all RWAs: sums of CoinGecko's /rwas/markets figures from the cached universe
 *   (no extra call).
 */

const n = z.number().nullable().optional();
const numStr = z.union([z.string(), z.number()]).nullable().optional();

const GlobalSchema = z.object({
  data: z.object({
    total_market_cap: z.record(z.string(), z.number()),
    total_volume: z.record(z.string(), z.number()),
    market_cap_change_percentage_24h_usd: n,
    market_cap_percentage: z.record(z.string(), z.number()).optional(),
    fear_and_greed_index: z
      .object({ value: z.number().nullable().optional(), sentiment: z.string().nullable().optional() })
      .nullable()
      .optional(),
    updated_at: n,
  }),
});

const DefiSchema = z.object({
  data: z.object({ defi_market_cap: numStr, trading_volume_24h: numStr, defi_dominance: numStr }),
});

const McapChartSchema = z.object({
  market_cap_chart: z.object({ market_cap: z.array(z.tuple([z.number(), z.number()])) }),
});

export interface MarketOverview {
  totalMarketCapUsd: number | null;
  marketCapChange24hPct: number | null;
  totalVolume24hUsd: number | null;
  btcDominancePct: number | null;
  defiMarketCapUsd: number | null;
  defiDominancePct: number | null;
  fearGreed: { value: number; label: string } | null;
  /** 7-day total market cap, thinned (Pro only; null on Demo). */
  marketCapTrend: number[] | null;
  marketCapTrendPlanRequired: boolean;
  tokenizedStocks: { marketCapUsd: number; volume24hUsd: number; assets: number } | null;
  tokenizedAll: { marketCapUsd: number; volume24hUsd: number; assets: number } | null;
  generatedAt: string;
}

const toNum = (v: unknown) => {
  const x = typeof v === "number" ? v : Number(v);
  return Number.isFinite(x) ? x : null;
};

const FG_LABEL: Record<string, string> = {
  extreme_fear: "Extreme fear",
  fear: "Fear",
  neutral: "Neutral",
  greed: "Greed",
  extreme_greed: "Extreme greed",
};

/** "extreme_fear" → "Extreme fear"; falls back to the value band when the label is missing. */
export function fearGreedLabel(value: number, sentiment?: string | null): string {
  if (sentiment && FG_LABEL[sentiment]) return FG_LABEL[sentiment]!;
  if (value <= 24) return "Extreme fear";
  if (value <= 44) return "Fear";
  if (value <= 55) return "Neutral";
  if (value <= 75) return "Greed";
  return "Extreme greed";
}

/** Sums CoinGecko's tokenized market cap and volume per underlying (each RWA counted once). */
export function sumTokenized(
  assets: { rwaId: string; assetClass: string; ref: { marketCapUsd: number | null; volume24hUsd: number | null } }[],
  cls?: string,
) {
  const seen = new Set<string>();
  let marketCapUsd = 0;
  let volume24hUsd = 0;
  for (const a of assets) {
    if ((cls && a.assetClass !== cls) || seen.has(a.rwaId)) continue;
    seen.add(a.rwaId);
    marketCapUsd += a.ref.marketCapUsd ?? 0;
    volume24hUsd += a.ref.volume24hUsd ?? 0;
  }
  return { marketCapUsd, volume24hUsd, assets: seen.size };
}

export async function getMarketOverview(): Promise<MarketOverview> {
  const paid = hasPaidPlan();
  const [g, d, chart, u] = await Promise.all([
    cgGet("/global", GlobalSchema, ENDPOINTS.global.ttlSeconds).catch(() => null),
    cgGet("/global/decentralized_finance_defi", DefiSchema, ENDPOINTS.global_defi.ttlSeconds).catch(() => null),
    paid
      ? cgGet("/global/market_cap_chart?days=7", McapChartSchema, ENDPOINTS.global_market_cap_chart.ttlSeconds, {
          paid: true,
        }).catch(() => null)
      : Promise.resolve(null),
    readUniverse(),
  ]);

  const fg = g?.data.fear_and_greed_index;
  const fgValue = toNum(fg?.value);
  const series = chart?.market_cap_chart.market_cap.map((p) => p[1]) ?? null;
  const step = series ? Math.max(1, Math.floor(series.length / 60)) : 1;

  return {
    totalMarketCapUsd: g?.data.total_market_cap.usd ?? null,
    marketCapChange24hPct: toNum(g?.data.market_cap_change_percentage_24h_usd),
    totalVolume24hUsd: g?.data.total_volume.usd ?? null,
    btcDominancePct: toNum(g?.data.market_cap_percentage?.btc),
    defiMarketCapUsd: toNum(d?.data.defi_market_cap),
    defiDominancePct: toNum(d?.data.defi_dominance),
    fearGreed: fgValue === null ? null : { value: fgValue, label: fearGreedLabel(fgValue, fg?.sentiment) },
    marketCapTrend: series ? series.filter((_, i) => i % step === 0 || i === series.length - 1) : null,
    marketCapTrendPlanRequired: !paid,
    tokenizedStocks: u ? sumTokenized(u.assets, "stock") : null,
    tokenizedAll: u ? sumTokenized(u.assets) : null,
    generatedAt: new Date().toISOString(),
  };
}
