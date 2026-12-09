import "server-only";
import type { Scheduler } from "@/lib/feed/pipeline";
import { getAllRwaRows, prioritiseRoutes } from "@/lib/rwa/serve";
import type { Universe } from "@/lib/rwa/resolver";
import { getMemeRows } from "./memes";
import { facetCounts, queryRows, type FacetCounts, type RowQuery } from "./query";
import type { AssetRow, AssetTab } from "./types";

export interface ScreenerResult {
  rows: AssetRow[];
  total: number;
  hiddenRisky: number;
  /** Tokenized assets still loading on the server. */
  loading: boolean;
  counts: Universe["counts"] | null;
  /** Issuers present in this tab (for the filter menu); count respects every other filter. */
  issuers: { id: string; name: string; count: number }[];
  /** Per-option result counts for every filter menu. */
  facets: FacetCounts;
}

/**
 * Analyst screener: memes (from the cached feeds) and tokenized assets (from the RWA universe),
 * merged into one normalised AssetRow list, then filtered, sorted and paged.
 */
export async function getScreener(tab: AssetTab, q: RowQuery, schedule: Scheduler): Promise<ScreenerResult> {
  const wantMemes = tab === "all" || tab === "meme";
  const wantRwas = tab !== "meme";
  const [memes, rwas] = await Promise.all([
    wantMemes ? getMemeRows(schedule).catch(() => [] as AssetRow[]) : Promise.resolve([] as AssetRow[]),
    wantRwas ? getAllRwaRows(tab) : Promise.resolve(null),
  ]);
  const all = [...memes, ...(rwas?.rows ?? [])];

  const res = queryRows(all, q);
  const facets = facetCounts(all, q);

  // Every issuer in the tab stays listed (so a filter never makes the menu shrink); the count is
  // what picking it would show with the other filters (hidden high-risk tokens excluded).
  const issuerCount = new Map<string, { id: string; name: string; count: number }>();
  for (const r of rwas?.rows ?? []) {
    const id = r.rwa?.issuerId;
    if (!id || issuerCount.has(id)) continue;
    issuerCount.set(id, { id, name: r.rwa!.issuerName ?? id, count: facets.issuer[id] ?? 0 });
  }

  prioritiseRoutes(res.rows);
  return {
    ...res,
    loading: rwas?.loading ?? false,
    counts: rwas?.counts ?? null,
    issuers: [...issuerCount.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    facets,
  };
}
