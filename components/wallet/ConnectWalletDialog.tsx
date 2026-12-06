"use client";

import { WalletReadyState, type WalletName } from "@solana/wallet-adapter-base";
import { useWallet } from "@solana/wallet-adapter-react";
import { ExternalLink, Smartphone } from "lucide-react";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Phantom first, then other installed wallets, then the rest. */
const PREFERRED = ["Phantom", "Solflare", "Backpack"];

function rank(name: string, state: WalletReadyState) {
  const installed = state === WalletReadyState.Installed || state === WalletReadyState.Loadable ? 0 : 100;
  const pref = PREFERRED.indexOf(name);
  return installed + (pref === -1 ? 50 : pref);
}

const noopSubscribe = () => () => {};
const isMobileUA = () => /iphone|ipad|ipod|android/i.test(navigator.userAgent);

/** Deep links that open this page inside a wallet's in-app browser (iOS/Android without an extension). */
function deepLinks() {
  const url = encodeURIComponent(window.location.href);
  const ref = encodeURIComponent(window.location.origin);
  return [
    { name: "Phantom", href: `https://phantom.app/ul/browse/${url}?ref=${ref}` },
    { name: "Solflare", href: `https://solflare.com/ul/v1/browse/${url}?ref=${ref}` },
  ];
}

export function ConnectWalletDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { wallets, select, connected, connecting } = useWallet();
  // Browser-only values; the server snapshot keeps SSR deterministic.
  const mobile = useSyncExternalStore(noopSubscribe, isMobileUA, () => false);
  const href = useSyncExternalStore(noopSubscribe, () => window.location.href, () => "");
  const links = useMemo(() => (href ? deepLinks() : []), [href]);

  useEffect(() => {
    if (connected && open) onOpenChange(false);
  }, [connected, open, onOpenChange]);

  const sorted = useMemo(
    () =>
      [...wallets]
        .filter((w) => w.readyState !== WalletReadyState.Unsupported)
        .sort((a, b) => rank(a.adapter.name, a.readyState) - rank(b.adapter.name, b.readyState)),
    [wallets],
  );
  const detected = sorted.filter(
    (w) => w.readyState === WalletReadyState.Installed || w.readyState === WalletReadyState.Loadable,
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Connect a wallet</DialogTitle>
          <DialogDescription>
            Tailswipe never holds your funds or keys. Every buy is approved in your wallet.
          </DialogDescription>
        </DialogHeader>

        {detected.length > 0 && (
          <ul className="space-y-2">
            {detected.map((w) => (
              <li key={w.adapter.name}>
                <button
                  type="button"
                  disabled={connecting}
                  onClick={() => select(w.adapter.name as WalletName)}
                  className="flex w-full items-center gap-3 rounded-xl border border-border px-3 py-2.5 text-left hover:bg-muted disabled:opacity-60"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- wallet icons are data URIs */}
                  <img src={w.adapter.icon} alt="" width={28} height={28} className="size-7 rounded-md" />
                  <span className="flex-1 font-medium">{w.adapter.name}</span>
                  <span className="text-xs text-safe">{connecting ? "Connecting…" : "Detected"}</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {detected.length === 0 && mobile && (
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Smartphone className="size-4" aria-hidden /> Open Tailswipe inside your wallet app:
            </p>
            {links.map((l) => (
              <a
                key={l.name}
                href={l.href}
                className="flex items-center justify-between rounded-xl border border-border px-3 py-2.5 font-medium hover:bg-muted"
              >
                Open in {l.name} <ExternalLink className="size-4 text-muted-foreground" aria-hidden />
              </a>
            ))}
          </div>
        )}

        {detected.length === 0 && !mobile && (
          <div className="space-y-3 text-sm">
            <p className="text-muted-foreground">No Solana wallet found in this browser.</p>
            <a
              href="https://phantom.com/download"
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-xl border border-border px-3 py-2.5 font-medium hover:bg-muted"
            >
              Get Phantom <ExternalLink className="size-4 text-muted-foreground" aria-hidden />
            </a>
            <p className="text-xs text-muted-foreground">Already installed? Refresh this page after unlocking it.</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
