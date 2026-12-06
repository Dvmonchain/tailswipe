import "server-only";
import { getExchangeRates, getSolPrice, SOL_MINT } from "@/lib/coingecko/endpoints";
import { usdRatesFromBtcRates } from "@/lib/currency";
import { num } from "@/lib/format";
import type { RatesPayload } from "./types";

export type { RatesPayload };

export async function getRates(): Promise<RatesPayload> {
  const [ex, sol] = await Promise.all([getExchangeRates(), getSolPrice()]);
  const priceUsd = num(sol.data.attributes.token_prices[SOL_MINT]);
  if (priceUsd === null || priceUsd <= 0) throw new Error("SOL price unavailable");
  return {
    fx: usdRatesFromBtcRates(ex.rates),
    sol: { priceUsd, change24hPct: num(sol.data.attributes.h24_price_change_percentage?.[SOL_MINT]) },
    updatedAt: new Date().toISOString(),
  };
}
