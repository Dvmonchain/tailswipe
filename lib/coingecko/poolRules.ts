import type { PoolList } from "./schemas";

/**
 * Local versions of the megafilter rules behind Fresh and Safer picks, for the free Demo plan
 * (where /onchain/pools/megafilter isn't available). Same thresholds as the paid queries.
 */
export interface PoolRules {
  minAgeHours?: number;
  maxAgeHours?: number;
  minReserveUsd?: number;
  minVolume24hUsd?: number;
  minTx24h?: number;
}

export const FRESH_RULES: PoolRules = { minAgeHours: 2, maxAgeHours: 72, minReserveUsd: 20_000, minTx24h: 200 };
export const SAFER_RULES: PoolRules = { minAgeHours: 72, minReserveUsd: 100_000, minVolume24hUsd: 50_000 };

const num = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};

export function filterPools(list: PoolList, r: PoolRules, now = Date.now()): PoolList {
  const data = list.data.filter((p) => {
    const a = p.attributes;
    const created = a.pool_created_at ? Date.parse(a.pool_created_at) : NaN;
    const age = Number.isFinite(created) ? (now - created) / 3_600_000 : null;
    if (r.minAgeHours !== undefined && (age === null || age < r.minAgeHours)) return false;
    if (r.maxAgeHours !== undefined && (age === null || age > r.maxAgeHours)) return false;
    if (r.minReserveUsd !== undefined && num(a.reserve_in_usd) < r.minReserveUsd) return false;
    if (r.minVolume24hUsd !== undefined && num(a.volume_usd?.h24) < r.minVolume24hUsd) return false;
    if (r.minTx24h !== undefined) {
      const t = a.transactions?.h24;
      if (num(t?.buys) + num(t?.sells) < r.minTx24h) return false;
    }
    return true;
  });
  return { ...list, data };
}
