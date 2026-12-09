"use client";

import { createContext, useContext } from "react";

/**
 * Lightweight wallet "shell". The heavy wallet stack (wallet-adapter,
 * web3.js, Mobile Wallet Adapter) lives in components/wallet/WalletRuntime and
 * is loaded lazily; it pushes its state here. Everything else in the app
 * talks only to this interface, so pages render without that JavaScript (D29).
 */
/** Where wallet-adapter remembers the last-used wallet (enables auto-reconnect). */
export const WALLET_STORAGE_KEY = "tailswipe:wallet";

export interface WalletOption {
  name: string;
  icon: string;
  /** Detected in this browser (extension, in-app browser or Mobile Wallet Adapter). */
  installed: boolean;
}

export interface WalletState {
  /** The wallet runtime has loaded. */
  ready: boolean;
  connected: boolean;
  connecting: boolean;
  address: string | null;
  walletName: string | null;
  walletIcon: string | null;
  wallets: WalletOption[];
  select: (name: string) => void;
  disconnect: () => Promise<void>;
  /** Signs a serialized versioned transaction and returns the signed bytes. */
  signTransaction: ((tx: Uint8Array) => Promise<Uint8Array>) | null;
  /** Signs a plain message (no transaction, no fees); null if the wallet can't. */
  signMessage: ((message: Uint8Array) => Promise<Uint8Array>) | null;
}

export interface WalletShell extends WalletState {
  openConnect: () => void;
}

export const INITIAL_WALLET_STATE: WalletState = {
  ready: false,
  connected: false,
  connecting: false,
  address: null,
  walletName: null,
  walletIcon: null,
  wallets: [],
  select: () => {},
  disconnect: async () => {},
  signTransaction: null,
  signMessage: null,
};

export const WalletShellContext = createContext<WalletShell>({
  ...INITIAL_WALLET_STATE,
  openConnect: () => {},
});

export const useWalletShell = () => useContext(WalletShellContext);
