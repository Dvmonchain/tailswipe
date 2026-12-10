import type { AssetRow } from "@/lib/assets/types";

/**
 * "On Solana since": the creation date of a token's oldest Solana pool, read from CoinGecko's
 * multi-token response with include=top_pools. Pure; unit-tested on a recorded response.
 */

interface MultiWithPools {
  data: { attributes: { address: string }; relationships?: { top_pools?: { data: { id: string }[] } } }[];
  included?: { id: string; type: string; attributes: { pool_created_at?: string | null } }[];
}

/** mint → ISO date of its oldest top pool (only mints with at least one dated pool). */
export function earliestPoolDates(res: MultiWithPools | null | undefined): Map<string, string> {
  const created = new Map<string, number>();
  for (const p of res?.included ?? []) {
    if (p.type !== "pool") continue;
    const t = Date.parse(p.attributes.pool_created_at ?? "");
    if (Number.isFinite(t)) created.set(p.id, t);
  }
  const out = new Map<string, string>();
  for (const t of res?.data ?? []) {
    let min = Infinity;
    for (const { id } of t.relationships?.top_pools?.data ?? []) {
      const c = created.get(id);
      if (c !== undefined && c < min) min = c;
    }
    if (Number.isFinite(min)) out.set(t.attributes.address, new Date(min).toISOString());
  }
  return out;
}

/** "Feb 2026": month and year, the precision that matters for "how new is this on Solana". */
export function formatListedSince(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  return new Date(t).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
}

/**
 * Newest first: dated Solana arrivals (newest pool date), then undated tokens CoinGecko listed
 * recently, then the rest in the incoming order (volume). Stable; pure.
 */
export function newestOrder(rows: readonly AssetRow[], activatedAt: ReadonlyMap<string, number>): AssetRow[] {
  const key = (r: AssetRow) => {
    const t = r.solanaSince ? Date.parse(r.solanaSince) : NaN;
    if (Number.isFinite(t)) return [2, t] as const;
    const a = activatedAt.get(r.id);
    if (a) return [1, a * 1000] as const;
    return [0, 0] as const;
  };
  return rows
    .map((r, i) => ({ r, i, k: key(r) }))
    .sort((x, y) => y.k[0] - x.k[0] || y.k[1] - x.k[1] || x.i - y.i)
    .map((x) => x.r);
}

/**
 * How long ago it arrived on Solana, at a useful precision: "40m ago", "5h ago", "12d ago", then
 * "Since Feb 2026" after two months. Memecoins are hours old; tokenized stocks months.
 */
export function arrivalText(iso: string | null | undefined, now = Date.now()): string | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  const mins = Math.max(0, (now - t) / 60_000);
  if (mins < 60) return `${Math.max(1, Math.round(mins))}m ago`;
  if (mins < 48 * 60) return `${Math.round(mins / 60)}h ago`;
  if (mins < 60 * 24 * 60) return `${Math.round(mins / (24 * 60))}d ago`;
  return `Since ${formatListedSince(iso)}`;
}
