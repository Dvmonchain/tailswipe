"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { Copy, ExternalLink, LogOut, Wallet } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useBalances } from "@/lib/client/balances";
import { useMoney, useRates } from "@/lib/client/rates";
import { lamportsToSol } from "@/lib/currency";
import { solscanAccount } from "@/lib/swap/constants";
import { cn } from "@/lib/utils";
import { useConnectDialog } from "./WalletProviders";

export const shortAddress = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

export function WalletButton({ className }: { className?: string }) {
  const { connected, connecting, disconnect, wallet } = useWallet();
  const { address, data: bal } = useBalances();
  const { data: rates } = useRates();
  const money = useMoney();
  const { open } = useConnectDialog();
  const [panel, setPanel] = useState(false);

  if (!connected || !address) {
    return (
      <Button size="sm" onClick={open} disabled={connecting} className={cn("rounded-full", className)}>
        <Wallet aria-hidden /> {connecting ? "Connecting…" : "Connect"}
      </Button>
    );
  }

  const sol = bal ? lamportsToSol(bal.lamports) : null;
  return (
    <>
      <Button
        size="sm"
        variant="outline"
        onClick={() => setPanel(true)}
        className={cn("rounded-full font-mono", className)}
        aria-label={`Wallet ${shortAddress(address)}`}
      >
        {wallet?.adapter.icon && (
          // eslint-disable-next-line @next/next/no-img-element -- data URI icon
          <img src={wallet.adapter.icon} alt="" width={16} height={16} className="size-4 rounded-sm" />
        )}
        {sol === null ? shortAddress(address) : `${sol.toFixed(sol < 1 ? 3 : 2)} SOL`}
      </Button>

      <Dialog open={panel} onOpenChange={setPanel}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-mono">{shortAddress(address)}</DialogTitle>
            <DialogDescription>Connected with {wallet?.adapter.name ?? "wallet"}</DialogDescription>
          </DialogHeader>
          <dl className="space-y-1.5 rounded-xl bg-muted/50 p-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">SOL</dt>
              <dd className="font-mono tabular-nums">
                {sol === null ? "…" : sol.toFixed(4)}
                {sol !== null && rates && (
                  <span className="text-muted-foreground"> · {money(sol * rates.sol.priceUsd)}</span>
                )}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">USDC</dt>
              <dd className="font-mono tabular-nums">{bal ? (bal.usdcUnits / 1e6).toFixed(2) : "…"}</dd>
            </div>
          </dl>
          <div className="grid gap-2">
            <Button asChild variant="secondary">
              <Link href="/wallet" onClick={() => setPanel(false)}>
                My Snipes
              </Link>
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  void navigator.clipboard.writeText(address).then(() => toast("Address copied"));
                }}
              >
                <Copy aria-hidden /> Copy
              </Button>
              <Button asChild variant="outline">
                <a href={solscanAccount(address)} target="_blank" rel="noreferrer">
                  <ExternalLink aria-hidden /> Solscan
                </a>
              </Button>
            </div>
            <Button
              variant="ghost"
              className="text-danger"
              onClick={() => {
                setPanel(false);
                void disconnect();
              }}
            >
              <LogOut aria-hidden /> Disconnect
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
