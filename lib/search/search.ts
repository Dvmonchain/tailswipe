import "server-only";
import { getMemeRows } from "@/lib/assets/memes";
import type { AssetRow } from "@/lib/assets/types";
import { CoinGeckoError } from "@/lib/coingecko/client";
import { getTokenInfo, searchPools } from "@/lib/coingecko/endpoints";
import type { TokenInfo } from "@/lib/coingecko/schemas";
import {
  buildCard,
  cacheCard,
  getCachedCard,
  selectCandidates,
  type Candidate,
  type Scheduler,
} from "@/lib/feed/pipeline";
import type { FeedCard } from "@/lib/feed/types";
import { getAllRwaRows } from "@/lib/rwa/serve";
import { resolveMintFrom } from "@/lib/rwa/resolveMint";
import { readUniverse } from "@/lib/rwa/resolver";
import { classifyQuery, groupResults, matchScore } from "./rank";
import type { SearchClass, SearchItem, SearchResponse } from "./types";

const PER_GROUP = 20;
/** Unknown pool hits that get a fresh Safety Score (one token-info call each, cached 10 min). */
const SCORE_BUDGET = 6;

function rowItem(r: AssetRow, match: number): SearchItem | null {
  if (!r.solanaMint || r.assetClass === "other") return null;
  const meme = r.assetClass === "meme";
  return {
    mint: r.solanaMint,
    href: meme ? `/token/${r.solanaMint}${r.poolAddress ? `?pool=${r.poolAddress}` : ""}` : `/asset/${r.id}`,
    assetClass: r.assetClass as SearchClass,
    symbol: r.symbol,
    name: r.name,
    fullName: r.rwa?.fullName ?? null,
    issuerName: r.rwa?.issuerName ?? null,
    imageUrl: r.imageUrl,
    priceUsd: r.priceUsd,
    change24hPct: r.change24hPct,
    liquidityUsd: r.solanaLiquidityUsd,
    score: r.score ? { kind: r.score.kind, score: r.score.score, level: r.score.level } : null,
    match,
  };
}

/** GeckoTerminal names can arrive HTML-escaped ("S&amp;P 500"). */
export function unescapeHtml(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** Tiny pools from open search rank below real assets with the same name ("GOLD" vs gold). */
const THIN_POOL_USD = 100_000;
const THIN_POOL_MAX_MATCH = 40;

function cardItem(c: FeedCard, match: number): SearchItem {
  return {
    mint: c.mint,
    href: `/token/${c.mint}?pool=${c.poolAddress}`,
    assetClass: "meme",
    symbol: unescapeHtml(c.symbol),
    name: unescapeHtml(c.name),
    fullName: null,
    issuerName: null,
    imageUrl: c.imageUrl,
    priceUsd: c.priceUsd,
    change24hPct: c.change24hPct,
    liquidityUsd: c.liquidityUsd,
    score: { kind: "safety", score: c.safety.score, level: c.safety.level },
    match,
  };
}

async function scoredCard(c: Candidate): Promise<FeedCard> {
  const cached = await getCachedCard(c.pool.attributes.address).catch(() => null);
  if (cached) return cached;
  const info = await getTokenInfo(c.mint)
    .then((r) => r.data.attributes as TokenInfo)
    .catch((e: unknown) => {
      if (e instanceof CoinGeckoError && e.code === "NOT_FOUND") return null;
      throw e;
    });
  const card = buildCard(c, info, Date.now());
  void cacheCard(card);
  return card;
}

/**
 * Search across Tailswipe's CoinGecko-backed index (tokenized assets + scored memes) and
 * CoinGecko onchain pool search (any Solana token, including unknown mints).
 */
export async function search(query: string, schedule: Scheduler): Promise<SearchResponse> {
  const q = query.trim();
  const kind = classifyQuery(q);
  const base = { query, directHref: null, addressError: null, groups: [], indexLoading: false };
  if (kind === "evm" || kind === "invalid") return { ...base, addressError: kind };

  const [rwa, memes, universe] = await Promise.all([
    getAllRwaRows("all"),
    getMemeRows(schedule).catch(() => [] as AssetRow[]),
    readUniverse(),
  ]);
  const indexed = [...rwa.rows, ...memes];
  const byMint = new Map(indexed.flatMap((r) => (r.solanaMint ? [[r.solanaMint, r] as const] : [])));

  if (kind === "solana") {
    const resolved = resolveMintFrom(q, universe);
    const row = byMint.get(q);
    const items = row ? [rowItem(row, 100)].filter((x): x is SearchItem => !!x) : [];
    const directHref = resolved.kind === "rwa" ? `/asset/${resolved.id}` : `/token/${q}`;
    if (items.length || resolved.kind === "rwa")
      return { ...base, directHref, groups: groupResults(items, PER_GROUP), indexLoading: rwa.loading };
    // Unknown mint: CoinGecko onchain search finds its pools.
  }

  const items: SearchItem[] = [];
  if (kind === "text") {
    for (const r of indexed) {
      const m = matchScore(q, {
        symbol: r.symbol,
        name: r.name,
        fullName: r.rwa?.fullName,
        underlying: r.rwa?.underlying,
        underlyingName: r.rwa?.underlyingName,
        issuerName: r.rwa?.issuerName,
      });
      const it = m > 0 ? rowItem(r, m) : null;
      if (it) items.push(it);
    }
  }

  const pools = selectCandidates(await searchPools(q));
  const fresh: { c: Candidate; m: number }[] = [];
  for (const c of pools) {
    if (byMint.has(c.mint)) continue; // already listed from the index, with its score
    const resolved = resolveMintFrom(c.mint, universe);
    const symbol = unescapeHtml(c.base?.attributes.symbol ?? "?");
    const name = unescapeHtml(c.base?.attributes.name ?? "Unknown");
    const m = kind === "solana" ? 100 : Math.max(matchScore(q, { symbol, name }), 10);
    if (resolved.kind === "rwa") {
      // Tokenized asset the index hasn't loaded yet: still route it to its asset page.
      items.push({
        ...cardItem(buildCard(c, null), m),
        href: `/asset/${resolved.id}`,
        assetClass: resolved.assetClass as SearchClass,
        score: null,
      });
    } else if (fresh.length < SCORE_BUDGET) fresh.push({ c, m });
  }
  const cards = await Promise.allSettled(fresh.map((f) => scoredCard(f.c)));
  cards.forEach((r, i) => {
    if (r.status !== "fulfilled") return;
    const thin = (r.value.liquidityUsd ?? 0) < THIN_POOL_USD;
    items.push(cardItem(r.value, thin ? Math.min(fresh[i].m, THIN_POOL_MAX_MATCH) : fresh[i].m));
  });

  return {
    ...base,
    directHref: kind === "solana" ? `/token/${q}` : null,
    groups: groupResults(items, PER_GROUP),
    indexLoading: rwa.loading,
  };
}
