import { describe, expect, it } from "vitest";
import type { UniverseAsset } from "./resolver";
import { scoreUniverseAsset, toAssetRow } from "./rows";

const asset = (over: Partial<UniverseAsset> = {}): UniverseAsset => ({
  id: "nvidia-xstock",
  name: "NVIDIA xStock",
  symbol: "NVDAX",
  imageUrl: null,
  assetClass: "stock",
  rwaId: "nvidia",
  underlying: "NVDA",
  underlyingName: "Nvidia",
  issuerId: "xstocks-ecosystem",
  issuerName: "xStocks",
  issuerRecognized: true,
  solanaMint: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh",
  ref: { priceUsd: 133.2, marketCapUsd: 1e9, volume24hUsd: 5e7 },
  market: {
    priceUsd: 133.3,
    marketCapUsd: 5e7,
    fdvUsd: 5e7,
    volume24hUsd: 2e6,
    change1hPct: 0.1,
    change24hPct: 1.2,
    change7dPct: -2,
    sparkline7d: [130, 131, 133],
  },
  sol: { priceUsd: 133.4, liquidityUsd: 2_400_000, volume24hUsd: 850_000 },
  holders: 20_000,
  mintAuthority: true,
  freezeAuthority: true,
  venueCount: 40,
  ...over,
});

describe("RWA rows", () => {
  it("normalises a Solana token into a screener row with a Quality score", () => {
    const r = toAssetRow(asset(), true);
    expect(r).toMatchObject({
      id: "nvidia-xstock",
      assetClass: "stock",
      solanaMint: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh",
      priceUsd: 133.4,
      solanaLiquidityUsd: 2_400_000,
      tradable: true,
    });
    expect(r.score?.kind).toBe("quality");
    expect(r.score?.level).toBe("green");
    expect(r.score?.reasons.length).toBeLessThanOrEqual(3);
    expect(r.rwa).toMatchObject({ underlying: "NVDA", issuerName: "xStocks", referencePriceUsd: 133.2 });
    expect(r.rwa?.trackingPct).toBeCloseTo(0.1502, 3);
  });

  it("an asset that isn't on Solana is view-only: no score, never tradable", () => {
    const r = toAssetRow(asset({ id: "rwa:ibm", solanaMint: null, sol: null }), "pending");
    expect(r.score).toBeNull();
    expect(r.tradable).toBe(false);
    expect(r.solanaMint).toBeNull();
  });

  it("no pool but a Jupiter route: not a hard red, liquidity unknown, and says why", () => {
    const q = scoreUniverseAsset(asset({ sol: { priceUsd: 133.4, liquidityUsd: 0, volume24hUsd: 0 } }), true)!;
    expect(q.flags).not.toContain("NO_SOLANA_LIQUIDITY");
    expect(q.factors.find((f) => f.key === "liquidity")?.score).toBeNull();
    expect(q.reasons).toContain("No public pool: Jupiter routes it through market makers");
  });

  it("no pool and no Jupiter route: hard red", () => {
    const q = scoreUniverseAsset(asset({ sol: { priceUsd: null, liquidityUsd: 0, volume24hUsd: 0 } }), false)!;
    expect(q.flags).toContain("NO_SOLANA_LIQUIDITY");
    expect(q.level).toBe("red");
  });

  it("no pool while the route check is pending: not flagged yet", () => {
    const q = scoreUniverseAsset(asset({ sol: { priceUsd: null, liquidityUsd: 0, volume24hUsd: 0 } }), "pending")!;
    expect(q.flags).not.toContain("NO_SOLANA_LIQUIDITY");
  });

  it("falls back to the all-venue price when there's no Solana price", () => {
    const r = toAssetRow(asset({ sol: null }), "pending");
    expect(r.priceUsd).toBe(133.3);
  });
});
