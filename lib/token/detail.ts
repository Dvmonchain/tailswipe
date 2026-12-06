import "server-only";
import { CoinGeckoError } from "@/lib/coingecko/client";
import { getPool, getTokenInfo, getTokensMulti, getTopHolders } from "@/lib/coingecko/endpoints";
import type { TokenInfo } from "@/lib/coingecko/schemas";
import { buildCard, cacheCard, safetyInputFor, stripNetwork, type Candidate } from "@/lib/feed/pipeline";
import { num } from "@/lib/format";
import { computeSafety } from "@/lib/safety/score";
import type { TokenDetail, TopHolder } from "./types";

export class TokenNotFound extends Error {}

/** Finds the token's top pool when the caller didn't pass one. */
async function topPoolFor(mint: string): Promise<string | null> {
  const res = await getTokensMulti([mint]);
  const t = res.data.find((d) => d.attributes.address === mint);
  return stripNetwork(t?.relationships?.top_pools?.data[0]?.id);
}

/** Card + full safety breakdown for one token, built from CoinGecko pool + token info. */
export async function getTokenDetail(mint: string, poolHint: string | null): Promise<TokenDetail> {
  const pool = poolHint ?? (await topPoolFor(mint));
  if (!pool) throw new TokenNotFound("No pool found for this token");

  const [poolRes, info] = await Promise.all([
    getPool(pool),
    getTokenInfo(mint)
      .then((r) => r.data.attributes as TokenInfo)
      .catch((e: unknown) => {
        if (e instanceof CoinGeckoError && e.code === "NOT_FOUND") return null;
        throw e;
      }),
  ]);
  const byId = new Map((poolRes.included ?? []).map((x) => [x.id, x]));
  const rel = poolRes.data.relationships;
  const baseMint = stripNetwork(rel?.base_token?.data?.id);
  if (baseMint !== mint) throw new TokenNotFound("Pool does not belong to this token");

  const c: Candidate = {
    pool: poolRes.data,
    mint,
    base: byId.get(rel?.base_token?.data?.id ?? ""),
    quote: byId.get(rel?.quote_token?.data?.id ?? ""),
    dex: byId.get(rel?.dex?.data?.id ?? ""),
  };
  const now = Date.now();
  const card = buildCard(c, info, now);
  void cacheCard(card);
  const safety = computeSafety(safetyInputFor(c, info, now));
  const attrs = poolRes.data.attributes as Record<string, unknown>;
  const dist = info?.holders?.distribution_percentage ?? null;

  return {
    card,
    safety: { factors: safety.factors, reasons: safety.reasonDetails, flags: safety.flags },
    lockedLiquidityPct: num(attrs.locked_liquidity_percentage as string | null | undefined),
    distribution: dist
      ? {
          top10: num(dist.top_10),
          top11to20: num(dist["11_20"]),
          top21to40: num(dist["21_40"]),
          rest: num(dist.rest),
        }
      : null,
    developerHoldingPct: num(info?.developer_holding_percentage),
    gtScore: info?.gt_score ?? null,
    description: info?.description ? info.description.slice(0, 600) : null,
    websites: (info?.websites ?? []).filter((u) => /^https:\/\//.test(u)).slice(0, 3),
    twitter: info?.twitter_handle && /^\w{1,15}$/.test(info.twitter_handle) ? info.twitter_handle : null,
    telegram: info?.telegram_handle && /^\w{1,64}$/.test(info.telegram_handle) ? info.telegram_handle : null,
  };
}

export async function getTokenHolders(mint: string): Promise<TopHolder[]> {
  const res = await getTopHolders(mint, 20);
  return res.data.attributes.holders.map((h) => ({
    rank: h.rank,
    address: h.address,
    label: h.label ?? null,
    pct: num(h.percentage),
    valueUsd: num(h.value),
  }));
}
