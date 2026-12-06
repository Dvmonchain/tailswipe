import type { FxRates } from "@/lib/currency";

export interface RatesPayload {
  /** USD → currency multipliers. */
  fx: FxRates;
  sol: { priceUsd: number; change24hPct: number | null };
  updatedAt: string;
}
