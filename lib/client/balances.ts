"use client";

import { useQuery } from "@tanstack/react-query";
import type { Balances } from "@/lib/swap/plan";
import { fetchJson } from "./api";
import { useWalletShell } from "./wallet";

/** SOL + USDC balances of the connected wallet, via our server (never the browser RPC). */
export function useBalances() {
  const { address } = useWalletShell();
  const query = useQuery({
    queryKey: ["balances", address],
    queryFn: () => fetchJson<Balances>(`/api/wallet/${address}/balances`),
    enabled: Boolean(address),
    staleTime: 15_000,
    refetchInterval: 30_000,
    retry: 1,
  });
  return { address, ...query };
}
