import "server-only";
import type { AssetRow } from "@/lib/assets/types";
import { getScreener } from "@/lib/assets/screener";
import { CHART_TIMEFRAMES } from "@/lib/chart";
import { getOhlcv } from "@/lib/coingecko/endpoints";
import type { Scheduler } from "@/lib/feed/pipeline";
import { getAssetChart } from "@/lib/rwa/asset";
import { type CompareTf, toPctSeries } from "./series";

export interface CompareSeries {
  id: string;
  /** [ms, % change from the start of the range] */
  points: [number, number][];
}

export interface CompareResponse {
  tf: CompareTf;
  rows: AssetRow[];
  series: CompareSeries[];
  /** Ids asked for but not found (e.g. a meme that left the feeds). */
  missing: string[];
  generatedAt: string;
}

const MEME_TF = { "1d": "24h", "7d": "7d", "30d": "30d" } as const;

async function priceSeries(row: AssetRow, tf: CompareTf): Promise<[number, number | null][]> {
  if (row.rwa) {
    const chartId = row.solanaMint ? row.id : row.rwa.rwaId;
    const c = await getAssetChart(chartId, row.rwa.rwaId, tf);
    return c.prices;
  }
  if (!row.poolAddress) return [];
  const cfg = CHART_TIMEFRAMES[MEME_TF[tf]];
  const res = await getOhlcv(row.poolAddress, cfg.timeframe, cfg.aggregate, cfg.limit);
  return res.data.attributes.ohlcv_list
    .filter((r) => r.length >= 5)
    .map((r) => [r[0] * 1000, r[4]] as [number, number])
    .sort((a, b) => a[0] - b[0]);
}

/** Up to 3 assets side by side: their screener rows plus price lines indexed to % change. */
export async function getCompare(
  ids: string[],
  tf: CompareTf,
  schedule: Scheduler,
): Promise<CompareResponse> {
  const res = await getScreener(
    "all",
    { ids: new Set(ids), showRisky: true, sort: "volume", dir: "desc", offset: 0, limit: ids.length },
    schedule,
  );
  const byId = new Map(res.rows.map((r) => [r.id, r]));
  const rows = ids.map((id) => byId.get(id)).filter((r): r is AssetRow => Boolean(r));
  const series = await Promise.all(
    rows.map(async (r) => ({
      id: r.id,
      points: toPctSeries(await priceSeries(r, tf).catch(() => [])),
    })),
  );
  return {
    tf,
    rows,
    series,
    missing: ids.filter((id) => !byId.has(id)),
    generatedAt: new Date().toISOString(),
  };
}
