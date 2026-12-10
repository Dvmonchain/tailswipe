"use client";

import type { WalletError } from "@solana/wallet-adapter-base";
import { useCallback, useEffect, useMemo, useState, type ComponentType } from "react";
import { toast } from "sonner";
import {
  INITIAL_WALLET_STATE,
  WALLET_STORAGE_KEY,
  WalletShellContext,
  useWalletShell,
  type WalletState,
} from "@/lib/client/wallet";
import { isUserRejection } from "@/lib/swap/errors";
import { ConnectWalletDialog } from "./ConnectWalletDialog";

type Runtime = ComponentType<{ onChange: (s: WalletState) => void; onError: (e: WalletError) => void }>;

/** New visitors: keep the wallet stack off the first-paint path. */
const NEW_VISITOR_DELAY_MS = 5000;

/** Loads the wallet runtime once per tab. */
let runtimePromise: Promise<Runtime> | null = null;
const loadRuntime = () => (runtimePromise ??= import("./WalletRuntime").then((m) => m.default));

/**
 * Renders children immediately and loads the wallet stack after the page is
 * idle (or right away when the user asks to connect). See D29.
 */
export function WalletProviders({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<WalletState>(INITIAL_WALLET_STATE);
  const [Runtime, setRuntime] = useState<Runtime | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const load = useCallback(() => {
    void loadRuntime().then((R) => setRuntime(() => R));
  }, []);

  useEffect(() => {
    // Demo recording only: inlined as "" in every Vercel build, so this branch and its chunk are
    // dropped from production (lib/demo/watch.ts).
    const watch = process.env.NEXT_PUBLIC_DEMO_WATCH_ADDRESS;
    if (watch) void import("./demoWatchWallet").then((m) => m.registerWatchWallet(watch));
  }, []);

  useEffect(() => {
    // Returning users (a remembered wallet) reconnect as soon as the page is idle;
    // everyone else gets the wallet stack a few seconds in, or on first Connect tap.
    let remembered = false;
    try {
      remembered = Boolean(localStorage.getItem(WALLET_STORAGE_KEY));
    } catch {
      // storage blocked: treat as a new visitor
    }
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
    };
    let idleId: number | undefined;
    const t = setTimeout(
      () => {
        if (w.requestIdleCallback) idleId = w.requestIdleCallback(load, { timeout: 3000 });
        else load();
      },
      remembered ? 0 : NEW_VISITOR_DELAY_MS,
    );
    return () => {
      clearTimeout(t);
      if (idleId !== undefined) window.cancelIdleCallback?.(idleId);
    };
  }, [load]);

  const onError = useCallback((e: WalletError) => {
    if (isUserRejection(e)) toast("Connection cancelled");
    else toast.error(e.message || "Wallet error", { description: "Try again or pick another wallet." });
  }, []);

  const openConnect = useCallback(() => {
    load();
    setDialogOpen(true);
  }, [load]);

  const shell = useMemo(() => ({ ...state, openConnect }), [state, openConnect]);

  return (
    <WalletShellContext.Provider value={shell}>
      {children}
      {Runtime && <Runtime onChange={setState} onError={onError} />}
      <ConnectWalletDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </WalletShellContext.Provider>
  );
}

/** Opens the connect dialog. */
export const useConnectDialog = () => ({ open: useWalletShell().openConnect });
