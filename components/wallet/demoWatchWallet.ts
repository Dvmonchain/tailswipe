"use client";

import { PublicKey } from "@solana/web3.js";

/**
 * Registers a watch-only Wallet Standard wallet for the demo recording (see lib/demo/watch.ts).
 * It connects with a real public address, so balances and Jupiter quotes are real, and it has no
 * way to sign: signTransaction always throws and there is no signMessage.
 */
export function registerWatchWallet(address: string) {
  const account = {
    address,
    publicKey: new PublicKey(address).toBytes(),
    chains: ["solana:mainnet"] as const,
    features: ["solana:signTransaction"] as const,
  };
  const listeners = new Set<(p: unknown) => void>();
  const wallet = {
    version: "1.0.0" as const,
    name: "Demo (watch-only)",
    icon: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxIDEiPjxyZWN0IHdpZHRoPSIxIiBoZWlnaHQ9IjEiIGZpbGw9IiNmNmI3MmMiLz48L3N2Zz4=" as const,
    chains: ["solana:mainnet"] as const,
    accounts: [] as (typeof account)[],
    features: {
      "standard:connect": {
        version: "1.0.0",
        connect: async () => {
          wallet.accounts = [account];
          listeners.forEach((l) => l({ accounts: wallet.accounts }));
          return { accounts: wallet.accounts };
        },
      },
      "standard:disconnect": {
        version: "1.0.0",
        disconnect: async () => {
          wallet.accounts = [];
          listeners.forEach((l) => l({ accounts: wallet.accounts }));
        },
      },
      "standard:events": {
        version: "1.0.0",
        on: (_event: string, l: (p: unknown) => void) => {
          listeners.add(l);
          return () => listeners.delete(l);
        },
      },
      "solana:signTransaction": {
        version: "1.0.0",
        supportedTransactionVersions: ["legacy", 0],
        signTransaction: async () => {
          throw new Error("Watch-only demo wallet: it can't sign. Nothing was sent.");
        },
      },
    },
  };
  const cb = ({ register }: { register: (w: unknown) => void }) => register(wallet);
  window.dispatchEvent(new CustomEvent("wallet-standard:register-wallet", { detail: cb }));
  window.addEventListener("wallet-standard:app-ready", (e) =>
    (e as CustomEvent<{ register: (w: unknown) => void }>).detail.register(wallet),
  );
}
