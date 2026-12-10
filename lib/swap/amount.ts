/**
 * Buy amounts: what people type, in their own currency, and the limits that apply to it.
 * Pure and client-safe; unit-tested. Local → USD happens here with CoinGecko rates; USD → lamports
 * or USDC units happens only when the Jupiter quote is planned (lib/swap/plan.ts).
 */

import { SOL_RESERVE_LAMPORTS, type PayToken } from "./constants";

/** Below about $1, network fees and the token account dominate the buy. */
export const MIN_BUY_USD = 1;
/** High-risk (red) tokens keep a hard ceiling; everything else has no fixed maximum. */
export const RED_MAX_USD = 100;
/** Above this (USD equivalent), the buy needs a second tap. */
export const LARGE_ORDER_USD = 500;
/** A buy that moves the price more than this is blocked. */
export const MAX_IMPACT_PCT = 3;

/**
 * Locale-aware amount parsing: "1000", "1,000", "1.000,50", "€120", "₦150,000", "1 000", "12.5".
 * Currency symbols, letters and spaces are ignored. With both "," and "." the last one is the
 * decimal mark. With one kind used once, it is a thousands separator when exactly three digits
 * follow and the whole part is 1–3 digits other than "0" ("1,000", "1.000"); otherwise it is
 * the decimal mark ("12.5", "0,25", "0.250"). Returns null for anything that isn't a positive number.
 */
export function parseAmount(input: string): number | null {
  return normaliseAmount(input)?.value ?? null;
}

/** How many decimals the person typed ("120" → 0, "1.000,50" → 2), so we echo them exactly. */
export function typedDecimals(input: string): number {
  return Math.min(8, normaliseAmount(input)?.decimals ?? 0);
}

function normaliseAmount(input: string): { value: number; decimals: number } | null {
  const s = input.replace(/[^\d.,]/g, "");
  if (!/\d/.test(s)) return null;
  const lastDot = s.lastIndexOf(".");
  const lastComma = s.lastIndexOf(",");
  let normalised: string;
  if (lastDot >= 0 && lastComma >= 0) {
    const decimal = lastDot > lastComma ? "." : ",";
    const group = decimal === "." ? "," : ".";
    normalised = s.split(group).join("").replace(decimal, ".");
  } else if (lastDot >= 0 || lastComma >= 0) {
    const sep = lastDot >= 0 ? "." : ",";
    const parts = s.split(sep);
    const grouping =
      parts.length > 2 ||
      (parts[1]!.length === 3 && parts[0]!.length >= 1 && parts[0]!.length <= 3 && parts[0] !== "0");
    normalised = grouping ? parts.join("") : `${parts[0] || "0"}.${parts[1]}`;
  } else {
    normalised = s;
  }
  if (!/^\d+(\.\d+)?$/.test(normalised)) return null;
  const n = Number(normalised);
  if (!Number.isFinite(n) || n <= 0) return null;
  return { value: n, decimals: normalised.split(".")[1]?.length ?? 0 };
}

/**
 * Preset chips in local currency: USD presets converted, then rounded *up* to two significant
 * figures so they read naturally (₦1,530 → ₦1,600) and never fall below the USD value.
 */
export function friendlyLocal(usd: number, ratePerUsd: number): number {
  const v = usd * ratePerUsd;
  if (!(v > 0)) return 0;
  const step = 10 ** (Math.floor(Math.log10(v)) - 1);
  return Math.round(Math.ceil(v / step - 1e-9) * step * 100) / 100;
}

/** Largest USD amount the wallet can spend in this pay token, after fees and rent. null = unknown. */
export function maxSpendUsd(args: {
  pay: PayToken;
  balances: { lamports: number; usdcUnits: number } | null;
  solPriceUsd: number | null | undefined;
}): number | null {
  const { pay, balances, solPriceUsd } = args;
  if (!balances) return null;
  if (pay === "USDC") return balances.usdcUnits / 1e6;
  if (!solPriceUsd || !(solPriceUsd > 0)) return null;
  return (Math.max(0, balances.lamports - SOL_RESERVE_LAMPORTS) / 1e9) * solPriceUsd;
}

/** Rounds a local amount down to cents, so "Max" never fills in more than the wallet holds. */
export const floorCents = (v: number) => Math.floor(v * 100 + 1e-9) / 100;

export type AmountCheck =
  | { kind: "ok"; needsConfirm: boolean }
  | { kind: "empty" }
  | { kind: "invalid" }
  | { kind: "below_min" }
  | { kind: "red_cap" }
  | { kind: "over_balance"; maxUsd: number }
  | { kind: "over_liquidity"; maxUsd: number | null };

/**
 * Which limit (if any) an amount hits, in priority order. Never adjusts the amount: the caller
 * shows the message and disables Buy.
 */
export function checkAmount(args: {
  text: string;
  amountUsd: number | null;
  isRed: boolean;
  maxSpendUsd: number | null;
  /** Jupiter price impact for this amount, when quoted. */
  impactPct: number | null;
  /** Largest size under MAX_IMPACT_PCT, when found. */
  maxLiquidityUsd: number | null;
}): AmountCheck {
  const { text, amountUsd, isRed, impactPct } = args;
  if (!text.trim()) return { kind: "empty" };
  if (amountUsd === null || !(amountUsd > 0)) return { kind: "invalid" };
  // A hair of tolerance: presets are rounded in local currency and FX moves.
  if (amountUsd < MIN_BUY_USD * 0.995) return { kind: "below_min" };
  if (isRed && amountUsd > RED_MAX_USD * 1.005) return { kind: "red_cap" };
  if (args.maxSpendUsd !== null && amountUsd > args.maxSpendUsd) {
    return { kind: "over_balance", maxUsd: args.maxSpendUsd };
  }
  if (impactPct !== null && Math.abs(impactPct) > MAX_IMPACT_PCT) {
    return { kind: "over_liquidity", maxUsd: args.maxLiquidityUsd };
  }
  return { kind: "ok", needsConfirm: amountUsd > LARGE_ORDER_USD };
}

/**
 * Largest USD size whose price impact stays at or under `maxImpactPct`, by geometric bisection
 * between `lo` (known fine, or the minimum) and `hi` (known too large). Stops when the bounds are
 * within 10% or after `maxSteps` quotes. `impactAt` returns |impact| in %, or null if unquotable
 * (treated as too large). Returns null if even `lo` is too large.
 */
export async function searchMaxSize(
  impactAt: (usd: number) => Promise<number | null>,
  opts: { lo: number; hi: number; maxImpactPct?: number; maxSteps?: number },
): Promise<number | null> {
  const limit = opts.maxImpactPct ?? MAX_IMPACT_PCT;
  const ok = async (usd: number) => {
    const i = await impactAt(usd);
    return i !== null && Math.abs(i) <= limit;
  };
  let lo = opts.lo;
  let hi = opts.hi;
  if (!(await ok(lo))) return null;
  for (let step = 0; step < (opts.maxSteps ?? 8) && hi / lo > 1.1; step++) {
    const mid = Math.sqrt(lo * hi);
    if (await ok(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}
