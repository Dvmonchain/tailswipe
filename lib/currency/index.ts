/**
 * Pure currency helpers, shared by server and client. No I/O.
 */

export const SUPPORTED_CURRENCIES = [
  "NGN",
  "KES",
  "GHS",
  "ZAR",
  "USD",
  "EUR",
  "GBP",
  "INR",
  "BRL",
  "PHP",
  "IDR",
  "TRY",
  "MXN",
  "CAD",
  "AUD",
] as const;
export type Currency = (typeof SUPPORTED_CURRENCIES)[number];

export function isCurrency(v: unknown): v is Currency {
  return typeof v === "string" && (SUPPORTED_CURRENCIES as readonly string[]).includes(v);
}

/** USD → currency multipliers, e.g. { USD: 1, NGN: 1354.78 }. */
export type FxRates = Partial<Record<Currency, number>>;

/**
 * CoinGecko /exchange_rates is BTC-denominated: rates[x].value = units of x per 1 BTC.
 * USD → X = rates[x] / rates[usd].
 */
export function usdRatesFromBtcRates(rates: Record<string, { value: number }>): FxRates {
  const usd = rates.usd?.value;
  if (!usd || usd <= 0) return { USD: 1 };
  const out: FxRates = {};
  for (const c of SUPPORTED_CURRENCIES) {
    const v = rates[c.toLowerCase()]?.value;
    if (typeof v === "number" && v > 0) out[c] = v / usd;
  }
  out.USD = 1;
  return out;
}

export function convertUsd(usd: number, currency: Currency, rates: FxRates): number | null {
  const r = rates[currency];
  return r === undefined ? null : usd * r;
}

/** Best-effort default currency from a timezone/locale (e.g. Africa/Lagos → NGN). */
export function detectCurrency(timeZone?: string, locale?: string): Currency {
  const tz = timeZone ?? "";
  const byTz: Record<string, Currency> = {
    "Africa/Lagos": "NGN",
    "Africa/Nairobi": "KES",
    "Africa/Accra": "GHS",
    "Africa/Johannesburg": "ZAR",
    "Asia/Kolkata": "INR",
    "Asia/Calcutta": "INR",
    "Asia/Manila": "PHP",
    "Asia/Jakarta": "IDR",
    "Europe/Istanbul": "TRY",
    "America/Mexico_City": "MXN",
    "America/Sao_Paulo": "BRL",
    "Europe/London": "GBP",
    "America/Toronto": "CAD",
    "America/Vancouver": "CAD",
    "Australia/Sydney": "AUD",
    "Australia/Melbourne": "AUD",
  };
  if (byTz[tz]) return byTz[tz];
  const region = (locale ?? "").split(/[-_]/)[1]?.toUpperCase();
  const byRegion: Record<string, Currency> = {
    NG: "NGN",
    KE: "KES",
    GH: "GHS",
    ZA: "ZAR",
    IN: "INR",
    PH: "PHP",
    ID: "IDR",
    TR: "TRY",
    MX: "MXN",
    BR: "BRL",
    GB: "GBP",
    CA: "CAD",
    AU: "AUD",
    DE: "EUR",
    FR: "EUR",
    ES: "EUR",
    IT: "EUR",
    NL: "EUR",
    IE: "EUR",
    PT: "EUR",
  };
  if (region && byRegion[region]) return byRegion[region];
  if (tz.startsWith("Europe/")) return "EUR";
  return "USD";
}

/**
 * Formats a local-currency amount. Long-tail token prices can be tiny
 * (0.000002), so small values use significant digits instead of 2 decimals.
 */
export function formatMoney(
  amount: number,
  currency: Currency,
  opts: { compact?: boolean; whole?: boolean; subscript?: boolean } = {},
): string {
  const abs = Math.abs(amount);
  if (opts.subscript && abs > 0 && abs < 0.001) return formatSubscriptMoney(amount, currency);
  const base: Intl.NumberFormatOptions = { style: "currency", currency, currencyDisplay: "narrowSymbol" };
  let o: Intl.NumberFormatOptions;
  // minimumFractionDigits is explicit wherever max < the currency default (2): engines
  // resolve that conflict differently (Node "$1.0M" vs Chrome "$1M"), which broke hydration.
  if (opts.compact && abs >= 10_000)
    o = { ...base, notation: "compact", minimumFractionDigits: 0, maximumFractionDigits: 1 };
  else if (opts.whole && (abs >= 10 || Number.isInteger(amount)))
    o = { ...base, minimumFractionDigits: 0, maximumFractionDigits: 0 };
  else if (abs === 0) o = { ...base, maximumFractionDigits: 2 };
  else if (abs < 0.01) o = { ...base, maximumSignificantDigits: 3 };
  else if (abs < 1) o = { ...base, maximumFractionDigits: 4 };
  else if (abs >= 1000) o = { ...base, minimumFractionDigits: 0, maximumFractionDigits: 0 };
  else o = { ...base, maximumFractionDigits: 2 };
  return new Intl.NumberFormat("en-US", o).format(amount);
}

const SUBSCRIPT_DIGITS = "₀₁₂₃₄₅₆₇₈₉";
const toSubscript = (n: number) => [...String(n)].map((d) => SUBSCRIPT_DIGITS[Number(d)]).join("");

/**
 * Tiny prices the way traders read them: 0.00001230 → "0.0₄1230" (the
 * subscript counts the zeros after the decimal point). 4 significant digits.
 * Built by hand (not Intl) so server and browser render identical text.
 */
export function formatSubscriptMoney(amount: number, currency: Currency): string {
  const abs = Math.abs(amount);
  const zeros = Math.floor(-Math.log10(abs)) - (Number.isInteger(Math.log10(abs)) ? 1 : 0);
  const digits = Math.round(abs * 10 ** (zeros + 4))
    .toString()
    .slice(0, 4)
    .replace(/0+$/, "")
    .padEnd(2, "0");
  const parts = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
  }).formatToParts(0);
  const symbol = parts.find((p) => p.type === "currency")?.value ?? "";
  const symbolFirst =
    parts.findIndex((p) => p.type === "currency") < parts.findIndex((p) => p.type === "integer");
  const number = `0.0${toSubscript(zeros)}${digits}`;
  const signed = amount < 0 ? "-" : "";
  return symbolFirst ? `${signed}${symbol}${number}` : `${signed}${number} ${symbol}`;
}

// ---------------- Lamports math ----------------

export const LAMPORTS_PER_SOL = 1_000_000_000;

/**
 * USD → lamports for a SOL-paid swap. Rounds down so we never spend more than
 * the user asked for. Returns a bigint-safe integer (amounts here are tiny).
 */
export function usdToLamports(usd: number, solPriceUsd: number): number {
  if (!(usd > 0) || !(solPriceUsd > 0)) throw new Error("usd and solPriceUsd must be positive");
  return Math.floor((usd / solPriceUsd) * LAMPORTS_PER_SOL);
}

export function lamportsToSol(lamports: number): number {
  return lamports / LAMPORTS_PER_SOL;
}

/** USD → USDC base units (6 decimals), rounded down. */
export function usdToUsdcUnits(usd: number): number {
  if (!(usd > 0)) throw new Error("usd must be positive");
  return Math.floor(usd * 1_000_000);
}

/** Token base units → UI amount. */
export function fromBaseUnits(amount: string | number | bigint, decimals: number): number {
  return Number(amount) / 10 ** decimals;
}
