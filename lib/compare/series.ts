export const MAX_COMPARE = 3;
export const COMPARE_TFS = ["1d", "7d", "30d"] as const;
export type CompareTf = (typeof COMPARE_TFS)[number];

/** "a,b,a,c,d" → ["a","b","c"]: unique, in order, at most 3. */
export function parseCompareIds(raw: string | null | undefined): string[] {
  const out: string[] = [];
  for (const s of (raw ?? "").split(",")) {
    const id = s.trim();
    if (id && !out.includes(id)) out.push(id);
    if (out.length === MAX_COMPARE) break;
  }
  return out;
}

/**
 * Prices → % change from the first valid price, so assets with very different prices share one
 * axis (an index, not two scales). Points with no or non-positive price are dropped.
 */
export function toPctSeries(points: readonly (readonly [number, number | null])[]): [number, number][] {
  const clean = points.filter((p): p is readonly [number, number] => p[1] !== null && p[1] > 0);
  if (!clean.length) return [];
  const base = clean[0]![1];
  return clean.map(([t, v]) => [t, ((v - base) / base) * 100]);
}

/** Last value of a % series (the period's change), or null when empty. */
export const periodChange = (s: readonly [number, number][]) => (s.length ? s[s.length - 1]![1] : null);
