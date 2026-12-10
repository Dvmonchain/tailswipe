import { isSolanaAddress } from "@/lib/solana/address";
import { SEARCH_CLASS_LABEL, SEARCH_CLASSES, type SearchGroup, type SearchItem } from "./types";

/** What the person typed: words, a Solana address, an Ethereum-style address, or a broken address. */
export type QueryKind = "text" | "solana" | "evm" | "invalid";

export function classifyQuery(raw: string): QueryKind {
  const q = raw.trim();
  if (/^0x[0-9a-f]{6,}$/i.test(q)) return "evm";
  if (isSolanaAddress(q)) return "solana";
  // One long unbroken run of letters and digits looks like an address, not a name.
  if (/^[A-Za-z0-9]{30,}$/.test(q)) return "invalid";
  return "text";
}

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();

export interface MatchFields {
  symbol: string;
  name: string;
  fullName?: string | null;
  underlying?: string | null;
  underlyingName?: string | null;
  issuerName?: string | null;
}

/** 0 = no match; 100 = exact ticker. Pure. */
export function matchScore(rawQuery: string, f: MatchFields): number {
  const q = norm(rawQuery);
  if (!q) return 0;
  const sym = norm(f.symbol);
  const names = [f.name, f.underlyingName, f.fullName].filter((x): x is string => !!x).map(norm);
  const under = f.underlying ? norm(f.underlying) : "";
  if (sym === q) return 100;
  if (under === q) return 95;
  if (names.some((n) => n === q)) return 90;
  if (sym.startsWith(q)) return 70;
  if (names.some((n) => n.startsWith(q))) return 65;
  if (names.some((n) => n.includes(` ${q}`) || n.includes(`(${q}`))) return 50;
  // Mid-word matches only for 4+ characters ("uso" must not find "Ferguson").
  if (q.length >= 4 && names.some((n) => n.includes(q))) return 30;
  if (f.issuerName && norm(f.issuerName).includes(q)) return 15;
  return 0;
}

const byRelevance = (a: SearchItem, b: SearchItem) =>
  b.match - a.match ||
  Number(b.score !== null) - Number(a.score !== null) ||
  (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0);

/**
 * Groups hits by class (deduped by mint, best first) and orders the groups by their best match,
 * so "Tesla" opens on Stocks and "BONK" on Memes. Pure.
 */
export function groupResults(items: SearchItem[], perGroup: number): SearchGroup[] {
  const seen = new Set<string>();
  const groups = SEARCH_CLASSES.map((cls) => ({
    assetClass: cls,
    label: SEARCH_CLASS_LABEL[cls],
    items: [] as SearchItem[],
  }));
  for (const it of [...items].filter((i) => i.match > 0).sort(byRelevance)) {
    if (seen.has(it.mint)) continue;
    seen.add(it.mint);
    const g = groups.find((x) => x.assetClass === it.assetClass)!;
    if (g.items.length < perGroup) g.items.push(it);
  }
  const order = (c: string) => SEARCH_CLASSES.indexOf(c as (typeof SEARCH_CLASSES)[number]);
  // A real-world asset that matches exactly ("gold", "USO", "NVDA") leads over a memecoin that
  // merely borrowed the name; then the stronger group (its top three hits) goes first.
  const lead = (g: SearchGroup) =>
    g.items[0].match + (g.assetClass !== "meme" && g.items[0].match >= 90 ? 15 : 0);
  const depth = (g: SearchGroup) => g.items.slice(0, 3).reduce((n, it) => n + it.match, 0);
  return groups
    .filter((g) => g.items.length > 0)
    .sort((a, b) => lead(b) - lead(a) || depth(b) - depth(a) || order(a.assetClass) - order(b.assetClass));
}
