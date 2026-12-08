import { describe, expect, it } from "vitest";
import { filterPools, FRESH_RULES, SAFER_RULES } from "./poolRules";
import type { PoolList } from "./schemas";

const NOW = Date.UTC(2026, 11, 8, 12);
const pool = (ageH: number, reserve: number, vol: number, tx: number) =>
  ({
    id: `p${ageH}-${reserve}`,
    type: "pool",
    attributes: {
      pool_created_at: new Date(NOW - ageH * 3_600_000).toISOString(),
      reserve_in_usd: String(reserve),
      volume_usd: { h24: String(vol) },
      transactions: { h24: { buys: tx / 2, sells: tx / 2 } },
    },
  }) as unknown as PoolList["data"][number];

describe("Demo-plan pool rules", () => {
  it("Fresh: 2–72h old, ≥ $20K liquidity, ≥ 200 trades", () => {
    const l = {
      data: [
        pool(1, 50_000, 1e5, 500),
        pool(10, 50_000, 1e5, 500),
        pool(100, 50_000, 1e5, 500),
        pool(10, 5_000, 1e5, 500),
        pool(10, 50_000, 1e5, 100),
      ],
    };
    expect(filterPools(l, FRESH_RULES, NOW).data.map((p) => p.id)).toEqual(["p10-50000"]);
  });
  it("Safer: > 72h old, ≥ $100K liquidity, ≥ $50K volume", () => {
    const l = {
      data: [
        pool(100, 200_000, 60_000, 10),
        pool(10, 200_000, 60_000, 10),
        pool(100, 50_000, 60_000, 10),
        pool(100, 200_000, 10_000, 10),
      ],
    };
    expect(filterPools(l, SAFER_RULES, NOW).data.map((p) => p.id)).toEqual(["p100-200000"]);
  });
});
