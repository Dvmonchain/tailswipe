import { SAFETY_CONFIG, type CurvePoint, type SafetyConfig } from "./config";
import { formatAgeHours, formatCountCompact, formatUsdCompact } from "../format";

/**
 * Tailswipe Safety Score v1 — pure function, no I/O.
 * Inputs are already-parsed numbers from CoinGecko; null means "unknown".
 */

export type TriState = "yes" | "no" | "unknown";
export type SafetyLevel = "green" | "yellow" | "red";
export type Confidence = "high" | "medium" | "low";

export interface SafetyInput {
  gtScore: number | null;
  isHoneypot: TriState;
  mintAuthority: TriState;
  freezeAuthority: TriState;
  liquidityUsd: number | null;
  /** Hours since pool creation. */
  ageHours: number | null;
  holderCount: number | null;
  /** % of supply held by the top 10 wallets (0–100). */
  top10Pct: number | null;
  buys24h: number | null;
  sells24h: number | null;
  priceChange1hPct: number | null;
  priceChange24hPct?: number | null;
  developerHoldingPct?: number | null;
  /** CoinGecko/GeckoTerminal has verified this token's metadata. */
  gtVerified?: boolean;
}

export type FactorKey = keyof SafetyConfig["weights"];

export interface FactorResult {
  key: FactorKey;
  label: string;
  weight: number;
  /** 0–100, or null when the data is unknown. */
  score: number | null;
  /** Human-readable value, e.g. "$240K" or "unknown". */
  value: string;
}

export type ReasonTone = "good" | "warn" | "bad" | "info";

export interface Reason {
  text: string;
  tone: ReasonTone;
  /** Higher = more important to show first. */
  priority: number;
}

export interface SafetyResult {
  version: string;
  score: number;
  level: SafetyLevel;
  confidence: Confidence;
  /** Machine-readable flag codes, e.g. "MINT_AUTHORITY". */
  flags: string[];
  /** Human-readable reasons, most important first. */
  reasons: string[];
  /** Same reasons with tone, for coloring in the UI. */
  reasonDetails: Reason[];
  factors: FactorResult[];
}

/** Normalizes CoinGecko's mixed "yes"/"no"/true/false/"unknown"/null values. */
export function toTriState(v: unknown): TriState {
  if (v === true || v === "yes" || v === "true") return "yes";
  if (v === false || v === "no" || v === "false") return "no";
  return "unknown";
}

/** Piecewise-linear interpolation, clamped at both ends. */
export function interpolate(x: number, points: readonly CurvePoint[], log = false): number {
  const f = (v: number) => (log ? Math.log10(Math.max(v, 1e-9)) : v);
  const fx = f(x);
  const first = points[0]!;
  const last = points[points.length - 1]!;
  if (fx <= f(first[0])) return first[1];
  if (fx >= f(last[0])) return last[1];
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i]!;
    const [x0, y0] = points[i - 1]!;
    if (fx <= f(x1)) {
      const t = (fx - f(x0)) / (f(x1) - f(x0));
      return y0 + t * (y1 - y0);
    }
  }
  return last[1];
}

function mean(xs: number[]): number | null {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

export function computeSafety(input: SafetyInput, cfg: SafetyConfig = SAFETY_CONFIG): SafetyResult {
  const c = cfg.curves;
  const b = cfg.bands;
  const reasons: Reason[] = [];
  const flags: string[] = [];
  const add = (text: string, tone: ReasonTone, priority: number) => reasons.push({ text, tone, priority });

  // ---------- Hard red flags ----------
  if (input.isHoneypot === "yes") {
    flags.push("HONEYPOT");
    add("Flagged as a honeypot — you may not be able to sell", "bad", 100);
  }
  if (input.freezeAuthority === "yes") {
    flags.push("FREEZE_AUTHORITY");
    add("Freeze authority active — the creator can freeze your tokens", "bad", 99);
  }
  if (input.mintAuthority === "yes") {
    flags.push("MINT_AUTHORITY");
    add("Mint authority active — the creator can print more supply", "bad", 98);
  }
  if (input.liquidityUsd !== null && input.liquidityUsd < cfg.hard.minLiquidityUsd) {
    flags.push("LOW_LIQUIDITY");
    add(`Liquidity ${formatUsdCompact(input.liquidityUsd)} — too thin to trade safely`, "bad", 97);
  }
  if (
    input.sells24h === 0 &&
    input.buys24h !== null &&
    input.buys24h > cfg.hard.honeypotPatternMinBuys
  ) {
    flags.push("NO_SELLS");
    add(`${input.buys24h} buys but zero sells in 24h — classic honeypot pattern`, "bad", 96);
  }

  // ---------- Authority info (positive / unknown) ----------
  if (input.mintAuthority === "no") add("Mint authority renounced", "good", 40);
  if (input.freezeAuthority === "no") add("Freeze authority renounced", "good", 39);
  const authUnknown = [input.mintAuthority, input.freezeAuthority].filter((x) => x === "unknown").length;
  if (authUnknown === 2) add("Couldn't verify mint or freeze authority", "warn", 64);
  else if (input.mintAuthority === "unknown") add("Mint authority status unknown", "warn", 45);
  else if (input.freezeAuthority === "unknown") add("Freeze authority status unknown", "warn", 44);

  // ---------- Weighted factors ----------
  const w = cfg.weights;
  const factors: FactorResult[] = [];

  // GT Score
  {
    const s = input.gtScore;
    factors.push({
      key: "gtScore",
      label: "GeckoTerminal score",
      weight: w.gtScore,
      score: s === null ? null : Math.max(0, Math.min(100, s)),
      value: s === null ? "unknown" : `${Math.round(s)}/100`,
    });
    if (s === null) add("GeckoTerminal trust score unknown", "warn", 50);
    else if (s < b.gtScore.weak) add(`GeckoTerminal score ${Math.round(s)}/100 — weak`, "bad", 70);
    else if (s >= b.gtScore.strong) add(`GeckoTerminal score ${Math.round(s)}/100 — strong`, "good", 55);
    else add(`GeckoTerminal score ${Math.round(s)}/100 — average`, "info", 30);
  }

  // Liquidity
  {
    const l = input.liquidityUsd;
    factors.push({
      key: "liquidity",
      label: "Liquidity depth",
      weight: w.liquidity,
      score: l === null ? null : interpolate(l, c.liquidityUsd, true),
      value: l === null ? "unknown" : formatUsdCompact(l),
    });
    if (l === null) add("Liquidity unknown", "warn", 60);
    else if (l >= cfg.hard.minLiquidityUsd) {
      if (l < b.liquidity.thin) add(`Liquidity ${formatUsdCompact(l)} — thin`, "warn", 65);
      else if (l >= b.liquidity.healthy) add(`Liquidity ${formatUsdCompact(l)} — healthy`, "good", 60);
      else add(`Liquidity ${formatUsdCompact(l)} — moderate`, "info", 35);
    }
  }

  // Pool age
  {
    const h = input.ageHours;
    factors.push({
      key: "age",
      label: "Pool age",
      weight: w.age,
      score: h === null ? null : interpolate(Math.max(h, 0.01), c.ageHours, true),
      value: h === null ? "unknown" : formatAgeHours(h),
    });
    if (h === null) add("Pool age unknown", "warn", 40);
    else if (h < b.ageHours.veryNew) add(`Pool is ${formatAgeHours(h)} old — very new`, "warn", 68);
    else if (h < b.ageHours.new) add(`Pool is ${formatAgeHours(h)} old — still young`, "info", 32);
    else add(`Pool is ${formatAgeHours(h)} old — established`, "good", 45);
  }

  // Holders (count + concentration)
  {
    const parts: number[] = [];
    if (input.holderCount !== null) parts.push(interpolate(Math.max(input.holderCount, 1), c.holderCount, true));
    if (input.top10Pct !== null) parts.push(interpolate(input.top10Pct, c.top10Pct));
    const valueParts: string[] = [];
    if (input.holderCount !== null) valueParts.push(`${formatCountCompact(input.holderCount)} holders`);
    if (input.top10Pct !== null) valueParts.push(`top 10 hold ${Math.round(input.top10Pct)}%`);
    factors.push({
      key: "holders",
      label: "Holders & distribution",
      weight: w.holders,
      score: mean(parts),
      value: valueParts.length ? valueParts.join(", ") : "unknown",
    });
    if (input.top10Pct !== null && input.top10Pct >= b.top10Pct.concentrated)
      add(`Top 10 wallets hold ${Math.round(input.top10Pct)}% — concentrated`, "bad", 75);
    else if (input.top10Pct !== null && input.top10Pct <= b.top10Pct.spread)
      add(`Top 10 wallets hold ${Math.round(input.top10Pct)}% — well spread`, "good", 50);
    if (input.holderCount !== null && input.top10Pct === null)
      add(`${formatCountCompact(input.holderCount)} holders`, "info", 25);
    if (input.holderCount === null && input.top10Pct === null) add("Holder data unknown", "warn", 35);
  }

  // Transaction health
  {
    const { buys24h: buys, sells24h: sells } = input;
    let score: number | null = null;
    let value = "unknown";
    if (buys !== null && sells !== null) {
      const total = buys + sells;
      const balance = total === 0 ? 0 : Math.min(buys, sells) / Math.max(buys, sells);
      const balanceScore = interpolate(balance, c.buySellBalance);
      const countScore = interpolate(Math.max(total, 1), c.txCount24h, true);
      score = (balanceScore + countScore) / 2;
      value = `${formatCountCompact(buys)} buys / ${formatCountCompact(sells)} sells (24h)`;
      if (total >= b.minTradesForBalance && balance < b.buySellBalance.lopsided && !flags.includes("NO_SELLS"))
        add(`Lopsided trading: ${value}`, "warn", 62);
      if (total < 50) add(`Only ${total} trades in 24h — very quiet`, "warn", 55);
    }
    factors.push({ key: "txHealth", label: "Transaction health", weight: w.txHealth, score, value });
  }

  // Volatility sanity: the worse of the 1h and 24h moves.
  {
    const ch1 = input.priceChange1hPct;
    const ch24 = input.priceChange24hPct ?? null;
    const parts: number[] = [];
    if (ch1 !== null) parts.push(interpolate(Math.abs(ch1), c.absChange1hPct));
    if (ch24 !== null) parts.push(interpolate(Math.abs(ch24), c.absChange24hPct));
    const fmtInt = (x: number) => `${x >= 0 ? "+" : ""}${Math.round(x)}%`;
    const fmt = (x: number) => `${x >= 0 ? "+" : ""}${Math.abs(x) >= 100 ? Math.round(x) : x.toFixed(1)}%`;
    const valueParts: string[] = [];
    if (ch1 !== null) valueParts.push(`${fmt(ch1)} 1h`);
    if (ch24 !== null) valueParts.push(`${fmt(ch24)} 24h`);
    factors.push({
      key: "volatility",
      label: "Volatility",
      weight: w.volatility,
      score: parts.length ? Math.min(...parts) : null,
      value: valueParts.length ? valueParts.join(", ") : "unknown",
    });
    if (ch1 !== null && Math.abs(ch1) >= b.absChange1hPct.wild)
      add(`Price moved ${fmtInt(ch1)} in the last hour — extreme swings`, "warn", 63);
    else if (ch24 !== null && Math.abs(ch24) >= b.absChange24hPct.wild)
      add(`Price moved ${fmtInt(ch24)} in 24h — extreme swings`, "warn", 63);
  }

  // Developer holding (informational, not weighted in v1)
  if (input.developerHoldingPct != null && input.developerHoldingPct >= b.developerHoldingPct.high)
    add(`Developer wallet holds ${Math.round(input.developerHoldingPct)}% of supply`, "warn", 58);

  // ---------- Combine ----------
  const known = factors.filter((f) => f.score !== null);
  const knownWeight = known.reduce((a, f) => a + f.weight, 0);
  const totalWeight = factors.reduce((a, f) => a + f.weight, 0);
  const missingShare = totalWeight === 0 ? 1 : 1 - knownWeight / totalWeight;

  let score =
    knownWeight === 0 ? 0 : known.reduce((a, f) => a + (f.score as number) * f.weight, 0) / knownWeight;

  let confidence: Confidence =
    missingShare > cfg.lowConfidenceMissingWeight || knownWeight === 0
      ? "low"
      : missingShare > 0 || authUnknown > 0
        ? "medium"
        : "high";
  // Both authorities unverifiable is serious unless CoinGecko has verified the token.
  const authBlind = authUnknown === 2 && !input.gtVerified;
  if (authBlind && confidence === "medium") confidence = "low";

  if (confidence === "low") {
    score = Math.min(score, cfg.lowConfidenceScoreCap);
    const dataGap = missingShare > cfg.lowConfidenceMissingWeight || knownWeight === 0;
    if (!flags.length && dataGap) add("Limited market data — treat with extra caution", "warn", 66);
  }
  if (flags.length) score = Math.min(score, cfg.hardFlagScoreCap);

  score = Math.round(score);
  const level: SafetyLevel = flags.length
    ? "red"
    : score >= cfg.levels.green
      ? "green"
      : score >= cfg.levels.yellow
        ? "yellow"
        : "red";

  // Risky tokens: biggest problems first. Green tokens: two strongest positives,
  // then any warning, so a caveat always makes the visible top 3.
  const sorted = [...reasons].sort((a, b2) => b2.priority - a.priority);
  let ordered = sorted;
  if (level === "green") {
    const good = sorted.filter((r) => r.tone === "good");
    const warn = sorted.filter((r) => r.tone === "bad" || r.tone === "warn");
    const rest = sorted.filter((r) => r.tone === "info");
    ordered = [...good.slice(0, 2), ...warn, ...good.slice(2), ...rest];
  }

  return {
    version: cfg.version,
    score,
    level,
    confidence,
    flags,
    reasons: ordered.map((r) => r.text),
    reasonDetails: ordered,
    factors,
  };
}
