"use client";

import { useQuery } from "@tanstack/react-query";
import { convertUsd, formatMoney, type Currency } from "@/lib/currency";
import { renderMoneyTokens } from "@/lib/format";
import type { RatesPayload } from "@/lib/rates/types";
import { fetchJson } from "./api";
import { useSettings } from "./settings";

export function useRates() {
  return useQuery({
    queryKey: ["rates"],
    queryFn: () => fetchJson<RatesPayload>("/api/rates"),
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  });
}

/**
 * Returns a formatter that renders a USD amount in the user's currency.
 * Falls back to USD while rates load (or if a rate is missing).
 */
export function useMoney() {
  const { currency } = useSettings();
  const { data } = useRates();
  return (
    usd: number | null | undefined,
    opts?: { compact?: boolean; whole?: boolean; subscript?: boolean },
  ) => {
    if (usd === null || usd === undefined) return "—";
    const local = data ? convertUsd(usd, currency, data.fx) : null;
    return local === null ? formatMoney(usd, "USD", opts) : formatMoney(local, currency, opts);
  };
}

export function useCurrency(): Currency {
  return useSettings().currency;
}

/** Renders server text containing {{usd:N}} tokens in the user's currency. */
export function useLocalText() {
  const money = useMoney();
  return (text: string) => renderMoneyTokens(text, (usd) => money(usd, { compact: true }));
}
