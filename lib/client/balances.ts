"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { useQuery } from "@tanstack/react-query";
import type { Balances } from "@/lib/swap/plan";
import { fetchJson } from "./api";

/** SOL + USDC balances of the connected wallet, via our server (never the browser RPC). */
export function useBalances() {
  const { publicKey } = useWallet();
  const address = publicKey?.toBase58() ?? null;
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
