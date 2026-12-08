import "server-only";
import { queryRows, type RowQuery } from "@/lib/assets/query";
import type { AssetRow, AssetTab } from "@/lib/assets/types";
import { ensureUniverse, type Universe } from "./resolver";
import { toAssetRow } from "./rows";
import { enqueueTradable, peekRoutes } from "./tradable";

export { SORT_KEYS, type SortKey } from "@/lib/assets/query";

export interface RwaQuery extends RowQuery {
  tab: AssetTab;
}

export interface RwaRowsResult {
  rows: AssetRow[];
  total: number;
  /** True while the resolver is still filling in the long tail ("Loading tokenized stocks…"). */
  loading: boolean;
  stage: Universe["stage"] | "starting";
  counts: Universe["counts"] | null;
  hiddenRisky: number;
}

export interface RwaUniverseRows {
  rows: AssetRow[];
  loading: boolean;
  stage: Universe["stage"] | "starting";
  counts: Universe["counts"] | null;
}

/** Every tokenized asset in a tab as normalised rows (Solana and view-only), with cached routes. */
export async function getAllRwaRows(tab: AssetTab): Promise<RwaUniverseRows> {
  const u = await ensureUniverse();
  if (!u) return { rows: [], loading: true, stage: "starting", counts: null };
  const routes = await peekRoutes(u.assets.filter((a) => a.solanaMint).map((a) => a.solanaMint!));
  const rows = u.assets
    .filter((a) => tab === "all" || a.assetClass === tab)
    .map((a) =>
      toAssetRow(
        a,
        a.solanaMint ? (routes.get(a.solanaMint) ?? { tradable: "pending", via: null }) : { tradable: false, via: null },
      ),
    );
  return { rows, loading: u.partial, stage: u.stage, counts: u.counts };
}

/** Rows people are looking at get their Jupiter route checked first. */
export function prioritiseRoutes(page: readonly AssetRow[]) {
  enqueueTradable(
    page
      .filter((r) => r.assetClass !== "meme" && r.solanaMint && r.tradable === "pending")
      .map((r) => ({ mint: r.solanaMint!, priority: 1e12 })),
  );
}

export async function getRwaRows(q: RwaQuery): Promise<RwaRowsResult> {
  const all = await getAllRwaRows(q.tab);
  const res = queryRows(all.rows, q);
  prioritiseRoutes(res.rows);
  return { ...res, loading: all.loading, stage: all.stage, counts: all.counts };
}
