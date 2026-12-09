"use client";

import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ApiTag } from "@/components/api/ApiTag";
import { SafetyBadge } from "@/components/safety/SafetyBadge";
import { TokenAvatar } from "@/components/token/TokenAvatar";
import { Button } from "@/components/ui/button";
import { fetchJson } from "@/lib/client/api";
import { track } from "@/lib/client/track";
import { useMoney } from "@/lib/client/rates";
import { isSolanaAddress } from "@/lib/solana/address";
import { solscanAccount } from "@/lib/swap/constants";
import type { WalletReport, WalletToken } from "@/lib/wallet/types";
import { cn } from "@/lib/utils";

/** "View any wallet": CoinGecko wallet PnL + quick risk check. Read-only; no connection needed. */
export function WalletCheck({ defaultAddress }: { defaultAddress: string | null }) {
  const [input, setInput] = useState(defaultAddress ?? "");
  const [address, setAddress] = useState<string | null>(defaultAddress);
  const valid = isSolanaAddress(input.trim());
  const q = useQuery({
    queryKey: ["wallet-report", address],
    queryFn: () => fetchJson<WalletReport>(`/api/wallet/${address}/report`),
    enabled: Boolean(address),
    staleTime: 30_000,
    retry: 1,
  });

  return (
    <div className="space-y-4">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) {
            track("wallet_check");
            setAddress(input.trim());
          }
        }}
      >
        <label className="sr-only" htmlFor="wallet-address">
          Solana wallet address
        </label>
        <input
          id="wallet-address"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Paste any Solana wallet address"
          autoComplete="off"
          spellCheck={false}
          className={cn(
            "focus-visible:ring-ring min-w-0 flex-1 rounded-xl border bg-transparent px-3 py-2 font-mono text-sm outline-none focus-visible:ring-2",
            input && !valid ? "border-danger" : "border-border",
          )}
          aria-invalid={Boolean(input) && !valid}
        />
        <Button type="submit" disabled={!valid}>
          <Search aria-hidden /> Check
        </Button>
      </form>
      <p className="text-muted-foreground text-xs">
        Read-only: checking a wallet never connects to it or moves funds.
      </p>

      {address && q.isPending && <div className="bg-muted/60 h-40 animate-pulse rounded-2xl" />}
      {q.isError && (
        <p className="border-border text-muted-foreground rounded-2xl border p-4 text-sm">
          {q.error.message.includes("Not found")
            ? "No trading history found for this wallet."
            : q.error.message}
        </p>
      )}
      {q.data && <Report r={q.data} />}
    </div>
  );
}

function signed(money: ReturnType<typeof useMoney>, v: number | null) {
  if (v === null) return "—";
  return `${v >= 0 ? "+" : "−"}${money(Math.abs(v))}`;
}

function Report({ r }: { r: WalletReport }) {
  const money = useMoney();
  const held = r.tokens.filter((t) => t.held);
  const past = r.tokens.filter((t) => !t.held);
  const { red, yellow, checked } = r.riskSummary;

  return (
    <div className="space-y-4">
      <section
        className="border-border grid grid-cols-2 gap-2 rounded-2xl border p-4 text-center"
        aria-label="Profit and loss"
      >
        <div>
          <p className="text-muted-foreground text-xs">Realized P&L</p>
          <p
            className={cn(
              "font-mono text-lg font-semibold tabular-nums",
              (r.realizedUsd ?? 0) >= 0 ? "text-safe" : "text-danger",
            )}
          >
            {signed(money, r.realizedUsd)}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground text-xs">Unrealized P&L</p>
          <p
            className={cn(
              "font-mono text-lg font-semibold tabular-nums",
              (r.unrealizedUsd ?? 0) >= 0 ? "text-safe" : "text-danger",
            )}
          >
            {signed(money, r.unrealizedUsd)}
          </p>
        </div>
        <p className="text-muted-foreground col-span-2 text-xs">
          {r.totalTokens} tokens traded ·{" "}
          <a
            href={solscanAccount(r.address)}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            Solscan
          </a>
        </p>
        <ApiTag section="wallet.pnl" className="col-span-2 text-left" />
      </section>

      <section className="space-y-2" aria-label="Risk check">
        <h3 className="font-semibold">Risk check</h3>
        {checked === 0 ? (
          <p className="text-muted-foreground text-sm">No long-tail tokens held right now.</p>
        ) : (
          <p
            className={cn(
              "rounded-xl p-3 text-sm",
              red ? "bg-danger/10 text-danger" : yellow ? "bg-warn/10 text-warn" : "bg-safe/10 text-safe",
            )}
          >
            {red
              ? `${red} of ${checked} held tokens have red flags (honeypot, freezable or mintable).`
              : yellow
                ? `No red flags, but ${yellow} of ${checked} held tokens have weak or missing scores.`
                : checked === 1
                  ? "The one long-tail token held passed the quick check."
                  : `All ${checked} held tokens passed the quick check.`}
          </p>
        )}
        <ul className="divide-border border-border divide-y rounded-2xl border">
          {held.map((t) => (
            <TokenRow key={t.mint} t={t} money={money} />
          ))}
        </ul>
        <p className="text-muted-foreground text-xs">
          Quick check uses CoinGecko token info: honeypot, freeze/mint authority and GeckoTerminal score.
        </p>
        <ApiTag section="wallet.risk" />
      </section>

      {past.length > 0 && (
        <section className="space-y-2" aria-label="Past trades">
          <h3 className="font-semibold">Sold</h3>
          <ul className="divide-border border-border divide-y rounded-2xl border">
            {past.map((t) => (
              <TokenRow key={t.mint} t={t} money={money} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function TokenRow({ t, money }: { t: WalletToken; money: ReturnType<typeof useMoney> }) {
  // CoinGecko leaves unrealized P&L empty when it can't price a holding: show "—", not a fake zero.
  const known = t.unrealizedUsd !== null || (!t.held && t.realizedUsd !== null) || (t.realizedUsd ?? 0) !== 0;
  const pnl = known ? (t.realizedUsd ?? 0) + (t.unrealizedUsd ?? 0) : null;
  return (
    <li className="flex items-center gap-3 p-3">
      <TokenAvatar src={null} symbol={t.symbol} size={32} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          {t.major ? (
            <span className="truncate font-medium">{t.symbol}</span>
          ) : (
            <Link href={`/token/${t.mint}`} className="truncate font-medium hover:underline">
              {t.symbol}
            </Link>
          )}
          {t.risk && <SafetyBadge level={t.risk.level} size="sm" />}
        </div>
        <p className="text-muted-foreground truncate text-xs">
          {t.risk?.issues.length
            ? t.risk.issues.join(" · ")
            : `bought ${money(t.boughtUsd, { compact: true })}`}
        </p>
      </div>
      <p
        className={cn(
          "font-mono text-sm tabular-nums",
          pnl === null ? "text-muted-foreground" : pnl >= 0 ? "text-safe" : "text-danger",
        )}
      >
        {signed(money, pnl)}
      </p>
    </li>
  );
}
