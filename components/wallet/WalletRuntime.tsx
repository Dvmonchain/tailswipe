"use client";

import type { Adapter, WalletError, WalletName } from "@solana/wallet-adapter-base";
import { WalletReadyState } from "@solana/wallet-adapter-base";
import { ConnectionProvider, WalletProvider, useWallet } from "@solana/wallet-adapter-react";
import { VersionedTransaction, clusterApiUrl } from "@solana/web3.js";
import { memo, useEffect } from "react";
import { WALLET_STORAGE_KEY, type WalletState } from "@/lib/client/wallet";

/**
 * The heavy wallet stack, loaded on demand by WalletProviders.
 * - Wallet Standard discovery (Phantom, Solflare, Backpack…): `wallets` is empty.
 * - Android browsers get Mobile Wallet Adapter automatically.
 * - The endpoint only tells adapters which cluster we're on; the browser never
 *   calls an RPC with our key (balances and swaps go through our API routes).
 */
const ENDPOINT = clusterApiUrl("mainnet-beta");
/** Stable reference: a fresh `[]` each render makes WalletProvider rebuild its list and loop. */
const NO_ADAPTERS: Adapter[] = [];

function WalletRuntime({
  onChange,
  onError,
}: {
  onChange: (s: WalletState) => void;
  onError: (e: WalletError) => void;
}) {
  return (
    <ConnectionProvider endpoint={ENDPOINT}>
      <WalletProvider
        wallets={NO_ADAPTERS}
        autoConnect
        onError={onError}
        localStorageKey={WALLET_STORAGE_KEY}
      >
        <Bridge onChange={onChange} />
      </WalletProvider>
    </ConnectionProvider>
  );
}

/** Memoized: shell updates re-render WalletProviders, which must not re-render the provider tree. */
export default memo(WalletRuntime);

function Bridge({ onChange }: { onChange: (s: WalletState) => void }) {
  const {
    wallets,
    wallet,
    publicKey,
    connected,
    connecting,
    select,
    disconnect,
    signTransaction,
    signMessage,
  } = useWallet();

  useEffect(() => {
    onChange({
      ready: true,
      connected,
      connecting,
      address: publicKey?.toBase58() ?? null,
      walletName: wallet?.adapter.name ?? null,
      walletIcon: wallet?.adapter.icon ?? null,
      wallets: wallets
        .filter((w) => w.readyState !== WalletReadyState.Unsupported)
        .map((w) => ({
          name: w.adapter.name,
          icon: w.adapter.icon,
          installed:
            w.readyState === WalletReadyState.Installed || w.readyState === WalletReadyState.Loadable,
        })),
      select: (name) => select(name as WalletName),
      disconnect,
      signTransaction: signTransaction
        ? async (bytes) => {
            const signed = await signTransaction(VersionedTransaction.deserialize(bytes));
            return signed.serialize();
          }
        : null,
      signMessage: signMessage ?? null,
    });
  }, [
    wallets,
    wallet,
    publicKey,
    connected,
    connecting,
    select,
    disconnect,
    signTransaction,
    signMessage,
    onChange,
  ]);

  return null;
}
