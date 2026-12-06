"use client";

import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import type { WalletError } from "@solana/wallet-adapter-base";
import { clusterApiUrl } from "@solana/web3.js";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { toast } from "sonner";
import { isUserRejection } from "@/lib/swap/errors";
import { ConnectWalletDialog } from "./ConnectWalletDialog";

/**
 * Wallets are discovered via Wallet Standard (Phantom, Solflare, Backpack…), so
 * `wallets` is empty. On Android browsers the adapter adds Mobile Wallet Adapter
 * automatically. The browser never talks to an RPC with our key: balances and
 * swaps go through our API routes; this public endpoint only tells adapters
 * which cluster we're on.
 */
const ENDPOINT = clusterApiUrl("mainnet-beta");

const ConnectDialogContext = createContext<{ open: () => void }>({ open: () => {} });
export const useConnectDialog = () => useContext(ConnectDialogContext);

export function WalletProviders({ children }: { children: React.ReactNode }) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const open = useCallback(() => setDialogOpen(true), []);
  const ctx = useMemo(() => ({ open }), [open]);

  const onError = useCallback((e: WalletError) => {
    if (isUserRejection(e)) toast("Connection cancelled");
    else toast.error(e.message || "Wallet error", { description: "Try again or pick another wallet." });
  }, []);

  return (
    <ConnectionProvider endpoint={ENDPOINT}>
      <WalletProvider wallets={[]} autoConnect onError={onError} localStorageKey="tailswipe:wallet">
        <ConnectDialogContext.Provider value={ctx}>
          {children}
          <ConnectWalletDialog open={dialogOpen} onOpenChange={setDialogOpen} />
        </ConnectDialogContext.Provider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
