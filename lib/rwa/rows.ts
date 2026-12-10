import { displayName } from "./displayName";
import type { AssetRow } from "@/lib/assets/types";
import { computeRwaQuality, type RwaQualityResult } from "@/lib/safety/rwa";
import type { UniverseAsset } from "./resolver";
import type { RouteInfo } from "./tradable";

/** Below this, a pool's price is too easily stale to judge tracking; use CoinGecko's all-venue price. */
export const MIN_POOL_FOR_PRICE_USD = 10_000;

/** Price shown and used for tracking: the Solana pool price when the pool is deep enough. */
export function displayPrice(a: UniverseAsset): number | null {
  const deep = (a.sol?.liquidityUsd ?? 0) >= MIN_POOL_FOR_PRICE_USD;
  return (deep ? a.sol?.priceUsd : null) ?? a.market.priceUsd ?? a.sol?.priceUsd ?? null;
}

/**
 * UniverseAsset → Asset Quality Score. Pure.
 *
 * Rules from real data (8 Dec 2026):
 * - Ondo tokens have tiny public pools (~$2K) yet Jupiter fills them through JupiterZ market
 *   makers (RFQ) with ~0.1–0.2% price impact. For RFQ-routed tokens, pool liquidity and pool
 *   volume aren't the right measure, so those factors are unknown (weight shared out).
 * - "No Solana liquidity" (hard red) means no pool AND no Jupiter route. While the route check is
 *   pending, an empty pool isn't flagged yet.
 * - A pool under $10K often shows a stale price, so tracking uses CoinGecko's all-venue price.
 */
export function scoreUniverseAsset(a: UniverseAsset, route: RouteInfo): RwaQualityResult | null {
  if (!a.solanaMint) return null;
  const pools = a.sol?.liquidityUsd ?? null;
  const rfq = route.tradable === true && route.via === "rfq";
  const closed = route.tradable === "market_closed";
  const unknownLiquidity = rfq || (pools === 0 && route.tradable !== false);
  const result = computeRwaQuality({
    issuerRecognized: a.issuerRecognized,
    issuerName: a.issuerName,
    solanaLiquidityUsd: unknownLiquidity ? null : pools,
    solanaPriceUsd: displayPrice(a),
    referencePriceUsd: a.ref.priceUsd,
    solanaVolume24hUsd: rfq || !a.sol ? null : a.sol.volume24hUsd,
    venueCount: a.venueCount,
    holderCount: a.holders,
    mintAuthority: a.mintAuthority,
    freezeAuthority: a.freezeAuthority,
  });
  if (rfq || closed) {
    result.reasonDetails.push(
      closed
        ? { text: "Buys open during US market hours only (Jupiter)", tone: "info", priority: 45 }
        : {
            text: "Bought through Jupiter's market makers (RFQ), not public pools",
            tone: "info",
            priority: 40,
          },
    );
    result.reasonDetails.sort((x, y) => y.priority - x.priority);
    result.reasons = result.reasonDetails.map((r) => r.text);
  }
  return result;
}

export function toAssetRow(
  a: UniverseAsset,
  route: RouteInfo,
  issuerSiteUrl: string | null = null,
): AssetRow {
  const q = scoreUniverseAsset(a, route);
  const tradable = route.tradable;
  return {
    id: a.id,
    assetClass: a.assetClass,
    name: displayName(a.name, a.issuerName),
    symbol: a.symbol,
    imageUrl: a.imageUrl,
    solanaMint: a.solanaMint,
    // CoinGecko sometimes has no decimals (e.g. XAUT0): fall back to the mint's own, from the buy check.
    decimals: a.decimals ?? route.decimals ?? null,
    priceUsd: displayPrice(a),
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
      ? {
          kind: "quality",
          version: q.version,
          score: q.score,
          level: q.level,
          flags: q.flags,
          reasons: q.reasonDetails.slice(0, 3),
        }
      : null,
    tradable: a.solanaMint ? tradable : false,
    via: route.via,
    buyStatus: a.solanaMint ? route.buyStatus : "not_on_solana",
    buyReason: a.solanaMint ? route.buyReason : "not_on_solana",
    payWith: a.solanaMint ? route.payWith : [],
    uiMultiplier: route.uiMultiplier,
    transferFeeBps: route.transferFeeBps,
    issuerSiteUrl: a.solanaMint && route.buyStatus === "restricted" ? issuerSiteUrl : null,
    solanaSince: a.solanaMint ? (a.solanaSince ?? null) : null,
    rwa: {
      rwaId: a.rwaId,
      underlying: a.underlying,
      underlyingName: a.underlyingName,
      issuerId: a.issuerId,
      issuerName: a.issuerName,
      issuerRecognized: a.issuerRecognized,
      fullName: a.name,
      referencePriceUsd: a.ref.priceUsd,
      trackingPct: q?.trackingPct ?? null,
      venueCount: a.venueCount,
      mintAuthority: a.mintAuthority,
      freezeAuthority: a.freezeAuthority,
    },
  };
}
