import "server-only";
import type { Scheduler } from "@/lib/feed/pipeline";
import { getAllRwaRows, prioritiseRoutes } from "@/lib/rwa/serve";
import type { Universe } from "@/lib/rwa/resolver";
import { getMemeRows } from "./memes";
import { queryRows, type RowQuery } from "./query";
import type { AssetRow, AssetTab } from "./types";

export interface ScreenerResult {
  rows: AssetRow[];
  total: number;
  hiddenRisky: number;
  /** Tokenized assets still loading on the server. */
  loading: boolean;
  counts: Universe["counts"] | null;
  /** Issuers present in this tab (for the filter menu). */
  issuers: { id: string; name: string; count: number }[];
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

  const issuerCount = new Map<string, { id: string; name: string; count: number }>();
  for (const r of rwas?.rows ?? []) {
    const id = r.rwa?.issuerId;
    if (!id) continue;
    const e = issuerCount.get(id) ?? { id, name: r.rwa!.issuerName ?? id, count: 0 };
    e.count++;
    issuerCount.set(id, e);
  }

  const res = queryRows(all, q);
  prioritiseRoutes(res.rows);
  return {
    ...res,
    loading: rwas?.loading ?? false,
    counts: rwas?.counts ?? null,
    issuers: [...issuerCount.values()].sort((a, b) => b.count - a.count),
  };
}
