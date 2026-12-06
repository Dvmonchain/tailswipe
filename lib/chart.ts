import type { OhlcvTimeframe } from "@/lib/coingecko/endpoints";

export const CHART_TIMEFRAMES = {
  "1h": { timeframe: "minute", aggregate: 1, limit: 60 },
  "24h": { timeframe: "minute", aggregate: 15, limit: 96 },
  "7d": { timeframe: "hour", aggregate: 4, limit: 42 },
  "30d": { timeframe: "hour", aggregate: 12, limit: 60 },
} as const satisfies Record<string, { timeframe: OhlcvTimeframe; aggregate: number; limit: number }>;

export type ChartTf = keyof typeof CHART_TIMEFRAMES;
export const CHART_TF_LIST = Object.keys(CHART_TIMEFRAMES) as ChartTf[];

export interface ChartResponse {
  tf: ChartTf;
  /** Ascending by time: [unixSeconds, open, high, low, close, volumeUsd] */
  candles: [number, number, number, number, number, number][];
}
