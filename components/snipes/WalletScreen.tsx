"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ApiTag, ApiToggle } from "@/components/api/ApiTag";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { WalletCheck } from "./WalletCheck";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { CurrencySelect } from "@/components/CurrencySelect";
import { Logo } from "@/components/Logo";
import { SafetyBadge } from "@/components/safety/SafetyBadge";
import { TokenAvatar } from "@/components/token/TokenAvatar";
import { Button } from "@/components/ui/button";
import { WalletButton } from "@/components/wallet/WalletButton";
import { useConnectDialog } from "@/components/wallet/WalletProviders";
import { fetchJson } from "@/lib/client/api";
import { useMoney } from "@/lib/client/rates";
import { useSnipes } from "@/lib/client/snipes";
import { useWalletShell } from "@/lib/client/wallet";
import { valueSnipe, type PricesResponse, type Snipe } from "@/lib/snipes/types";
import { solscanTx } from "@/lib/swap/constants";
import { cn } from "@/lib/utils";

function usePrices(mints: string[]) {
  const key = [...new Set(mints)].sort().slice(0, 30);
  return useQuery({
    queryKey: ["prices", key.join(",")],
    queryFn: () => fetchJson<PricesResponse>(`/api/prices?mints=${key.join(",")}`),
    enabled: key.length > 0,
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
}

export function WalletScreen() {
  const { address } = useWalletShell();
  const snipes = useSnipes(address);
  const { open } = useConnectDialog();
  const prices = usePrices(snipes.map((s) => s.mint));
  const money = useMoney();
  const [tab, setTab] = useState<"snipes" | "check">("snipes");

  const rows = snipes.map((s) => {
    const p = prices.data?.prices[s.mint];
    return { s, v: valueSnipe(s, p?.priceUsd, p?.decimals) };
  });
  const priced = rows.filter((r) => r.v.valueUsd !== null);
  const totalCost = priced.reduce((a, r) => a + r.s.costUsd, 0);
  const totalValue = priced.reduce((a, r) => a + (r.v.valueUsd ?? 0), 0);
  const totalPnl = totalValue - totalCost;

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-4">
      <header className="flex items-center justify-between gap-2 pt-3 pb-4">
        <Logo />
        <div className="flex items-center gap-2">
          <ApiToggle />
          <CurrencySelect className="w-[84px]" />
          <WalletButton />
        </div>
      </header>

      <Link
        href="/swipe"
        className="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden /> Back to swiping
      </Link>

      <main className="flex-1 space-y-4">
        <h1 className="text-2xl font-semibold">Wallet</h1>
        <Tabs value={tab} onValueChange={(v) => setTab(v as "snipes" | "check")}>
          <TabsList aria-label="Wallet views">
            <TabsTrigger value="snipes">My Snipes</TabsTrigger>
            <TabsTrigger value="check">Check a wallet</TabsTrigger>
          </TabsList>
          <TabsContent value="check" className="pt-2">
            <WalletCheck key={address ?? "none"} defaultAddress={address} />
          </TabsContent>
          <TabsContent value="snipes" className="space-y-4 pt-2">
            {!address ? (
              <div className="border-border space-y-3 rounded-2xl border p-6 text-center">
                <p className="text-muted-foreground">
                  Connect your wallet to see what you&apos;ve bought with Tailswipe.
                </p>
                <Button onClick={open}>Connect wallet</Button>
              </div>
            ) : snipes.length === 0 ? (
              <div className="border-border space-y-3 rounded-2xl border p-6 text-center">
                <p className="text-muted-foreground">
                  No snipes yet. Swipe right on a token you like to buy a small amount.
                </p>
                <Button asChild>
                  <Link href="/swipe">Start swiping</Link>
                </Button>
              </div>
            ) : (
              <>
                <section
                  aria-label="Totals"
                  className="border-border grid grid-cols-3 gap-2 rounded-2xl border p-4 text-center"
                >
                  <Stat label="Spent" value={money(totalCost)} />
                  <Stat label="Worth now" value={prices.isPending ? "…" : money(totalValue)} />
                  <Stat
                    label="P&L"
                    value={
                      prices.isPending ? "…" : `${totalPnl >= 0 ? "+" : "−"}${money(Math.abs(totalPnl))}`
                    }
                    tone={totalPnl >= 0 ? "up" : "down"}
                  />
                </section>
                <ul className="divide-border border-border divide-y rounded-2xl border">
                  {rows.map(({ s, v }) => (
                    <SnipeRow key={s.signature} s={s} v={v} money={money} />
                  ))}
                </ul>
                <p className="text-muted-foreground text-xs">
                  Saved in this browser. Values use the amount you bought; tokens sold or moved elsewhere
                  aren&apos;t tracked yet.
                </p>
                <ApiTag section="wallet.snipes" />
              </>
            )}
          </TabsContent>
        </Tabs>
      </main>

      <footer className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 py-4 text-[11px]">
        <span>Prices refresh every minute. Not financial advice.</span>
        <CoinGeckoAttribution />
      </footer>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "up" | "down" }) {
  return (
    <div>
      <p className="text-muted-foreground text-xs">{label}</p>
      <p
        className={cn(
          "font-mono text-lg font-semibold tabular-nums",
          tone === "up" && "text-safe",
          tone === "down" && "text-danger",
        )}
      >
        {value}
      </p>
    </div>
  );
}

function SnipeRow({
  s,
  v,
  money,
}: {
  s: Snipe;
  v: ReturnType<typeof valueSnipe>;
  money: ReturnType<typeof useMoney>;
}) {
  const up = (v.pnlUsd ?? 0) >= 0;
  return (
    <li className="flex items-center gap-3 p-3">
      <TokenAvatar src={s.imageUrl} symbol={s.symbol} size={36} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <Link
            href={`/token/${s.mint}${s.poolAddress ? `?pool=${s.poolAddress}` : ""}`}
            className="truncate font-medium hover:underline"
          >
            {s.symbol}
          </Link>
          <SafetyBadge level={s.safetyLevel} size="sm" />
        </div>
        <p className="text-muted-foreground flex items-center gap-1 text-xs">
          {new Date(s.boughtAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })} · paid{" "}
          {money(s.costUsd)}
          <a
            href={solscanTx(s.signature)}
            target="_blank"
            rel="noreferrer"
            aria-label="View transaction on Solscan"
          >
            <ExternalLink className="size-3" aria-hidden />
          </a>
        </p>
      </div>
      <div className="text-right font-mono text-sm tabular-nums">
        <p>{v.valueUsd === null ? "—" : money(v.valueUsd)}</p>
        {v.pnlPct !== null && (
          <p className={cn("text-xs", up ? "text-safe" : "text-danger")}>
            {up ? "+" : "−"}
            {Math.abs(v.pnlPct).toFixed(1)}%
          </p>
        )}
      </div>
    </li>
  );
}
