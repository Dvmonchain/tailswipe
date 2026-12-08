import type { AssetRow, Tradable } from "@/lib/assets/types";
import { computeRwaQuality, type RwaQualityResult } from "@/lib/safety/rwa";
import type { UniverseAsset } from "./resolver";

/**
 * UniverseAsset → AssetRow with its Asset Quality Score. Pure.
 *
 * Liquidity rule (from real data, 8 Dec 2026): many Ondo/xStocks Solana tokens have no public
 * pool CoinGecko can see, yet Jupiter routes them through market makers. So "no Solana
 * liquidity" (a hard red flag) means no pool AND no Jupiter route. With a route but no pool, the
 * liquidity factor is unknown (its weight is shared out) and a reason explains it.
 */
export function scoreUniverseAsset(a: UniverseAsset, tradable: Tradable): RwaQualityResult | null {
  if (!a.solanaMint) return null;
  const pools = a.sol?.liquidityUsd ?? null;
  const routedWithoutPool = pools === 0 && tradable === true;
  const result = computeRwaQuality({
    issuerRecognized: a.issuerRecognized,
    issuerName: a.issuerName,
    solanaLiquidityUsd: routedWithoutPool ? null : pools === 0 && tradable === "pending" ? null : pools,
    solanaPriceUsd: a.sol?.priceUsd ?? a.market.priceUsd,
    referencePriceUsd: a.ref.priceUsd,
    solanaVolume24hUsd: a.sol ? a.sol.volume24hUsd : null,
    venueCount: a.venueCount,
    holderCount: a.holders,
    mintAuthority: a.mintAuthority,
    freezeAuthority: a.freezeAuthority,
  });
  if (routedWithoutPool) {
    result.reasonDetails.push({ text: "No public pool: Jupiter routes it through market makers", tone: "info", priority: 40 });
    result.reasonDetails.sort((x, y) => y.priority - x.priority);
    result.reasons = result.reasonDetails.map((r) => r.text);
  }
  return result;
}

export function toAssetRow(a: UniverseAsset, tradable: Tradable): AssetRow {
  const q = scoreUniverseAsset(a, tradable);
  return {
    id: a.id,
    assetClass: a.assetClass,
    name: a.name,
    symbol: a.symbol,
    imageUrl: a.imageUrl,
    solanaMint: a.solanaMint,
    decimals: null,
    priceUsd: a.sol?.priceUsd ?? a.market.priceUsd,
    change1hPct: a.market.change1hPct,
    change24hPct: a.market.change24hPct,
    change7dPct: a.market.change7dPct,
    marketCapUsd: a.market.marketCapUsd,
    fdvUsd: a.market.fdvUsd,
    volume24hUsd: a.market.volume24hUsd,
    solanaLiquidityUsd: a.sol?.liquidityUsd ?? null,
    holders: a.holders,
    sparkline7d: a.market.sparkline7d,
    score: q
      ? { kind: "quality", version: q.version, score: q.score, level: q.level, flags: q.flags, reasons: q.reasonDetails.slice(0, 3) }
      : null,
    tradable: a.solanaMint ? tradable : false,
    rwa: {
      rwaId: a.rwaId,
      underlying: a.underlying,
      underlyingName: a.underlyingName,
      issuerId: a.issuerId,
      issuerName: a.issuerName,
      issuerRecognized: a.issuerRecognized,
      referencePriceUsd: a.ref.priceUsd,
      trackingPct: q?.trackingPct ?? null,
      venueCount: a.venueCount,
      mintAuthority: a.mintAuthority,
      freezeAuthority: a.freezeAuthority,
    },
  };
}
