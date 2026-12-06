"use client";

import { ShieldAlert, Zap } from "lucide-react";
import { useState } from "react";
import { SafetyBadge } from "@/components/safety/SafetyBadge";
import { TokenAvatar } from "@/components/token/TokenAvatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useLocalText, useMoney, useRates } from "@/lib/client/rates";
import { useSettings } from "@/lib/client/settings";
import { formatMoney } from "@/lib/currency";
import type { FeedCard } from "@/lib/feed/types";
import { cn } from "@/lib/utils";

export const BUY_PRESETS_USD = [1, 5, 10] as const;
export const MAX_BUY_USD = 100;

/**
 * Buy confirmation sheet. Phase 2: amount selection and quote preview.
 * Phase 3 wires the wallet + Jupiter order/sign/execute flow into `onConfirm`.
 */
export function BuySheet({
  card,
  open,
  onOpenChange,
}: {
  card: FeedCard | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { defaultBuyUsd, currency } = useSettings();
  const money = useMoney();
  const text = useLocalText();
  const { data: rates } = useRates();
  const [amountUsd, setAmountUsd] = useState<number>(defaultBuyUsd);
  const [custom, setCustom] = useState("");

  if (!card) return null;
  const estTokens = card.priceUsd ? amountUsd / card.priceUsd : null;
  const solCost = rates ? amountUsd / rates.sol.priceUsd : null;
  const customValid = custom === "" || (Number(custom) > 0 && Number(custom) <= MAX_BUY_USD);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="mx-auto max-w-lg rounded-t-3xl">
        <SheetHeader>
          <div className="flex items-center gap-3 pr-8">
            <TokenAvatar src={card.imageUrl} symbol={card.symbol} size={40} />
            <div className="min-w-0 flex-1 text-left">
              <SheetTitle className="truncate">Buy {card.symbol}</SheetTitle>
              <SheetDescription className="truncate">{card.name}</SheetDescription>
            </div>
            <SafetyBadge level={card.safety.level} score={card.safety.score} size="sm" />
          </div>
        </SheetHeader>

        <div className="space-y-4 px-4">
          {card.safety.level !== "green" && (
            <p className="flex items-start gap-2 rounded-xl bg-warn/10 p-3 text-sm text-warn">
              <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              <span>{text(card.safety.reasons.find((r) => r.tone === "bad" || r.tone === "warn")?.text ?? "Higher risk token")}</span>
            </p>
          )}

          <fieldset>
            <legend className="mb-2 text-sm font-medium">Amount</legend>
            <div className="grid grid-cols-4 gap-2">
              {BUY_PRESETS_USD.map((usd) => (
                <button
                  key={usd}
                  type="button"
                  onClick={() => {
                    setAmountUsd(usd);
                    setCustom("");
                  }}
                  aria-pressed={amountUsd === usd && custom === ""}
                  className={cn(
                    "rounded-xl border px-2 py-2.5 text-center font-mono text-sm tabular-nums transition",
                    amountUsd === usd && custom === ""
                      ? "border-safe bg-safe/15 text-safe"
                      : "border-border hover:bg-muted",
                  )}
                >
                  ${usd}
                </button>
              ))}
              <label className="relative">
                <span className="sr-only">Custom amount in US dollars (max {MAX_BUY_USD})</span>
                <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                <input
                  inputMode="decimal"
                  placeholder="Custom"
                  value={custom}
                  onChange={(e) => {
                    const v = e.target.value.replace(/[^\d.]/g, "");
                    setCustom(v);
                    const n = Number(v);
                    if (n > 0 && n <= MAX_BUY_USD) setAmountUsd(n);
                  }}
                  className={cn(
                    "w-full rounded-xl border bg-transparent py-2.5 pr-2 pl-5 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    customValid ? "border-border" : "border-danger",
                  )}
                  aria-invalid={!customValid}
                />
              </label>
            </div>
            {!customValid && <p className="mt-1 text-xs text-danger">Enter between $0.01 and ${MAX_BUY_USD}.</p>}
          </fieldset>

          <dl className="space-y-1.5 rounded-xl bg-muted/50 p-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">You pay</dt>
              <dd className="text-right font-mono tabular-nums">
                {money(amountUsd)}
                {currency !== "USD" && <span className="text-muted-foreground"> · {formatMoney(amountUsd, "USD")}</span>}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">In SOL</dt>
              <dd className="font-mono tabular-nums">{solCost === null ? "…" : `≈ ${solCost.toFixed(5)} SOL`}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">You get (est.)</dt>
              <dd className="font-mono tabular-nums">
                {estTokens === null ? "unknown" : `≈ ${estTokens.toLocaleString("en-US", { maximumSignificantDigits: 4 })} ${card.symbol}`}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Route</dt>
              <dd>Jupiter · best price</dd>
            </div>
          </dl>
        </div>

        <SheetFooter>
          <Button size="lg" disabled className="w-full bg-safe text-safe-foreground">
            <Zap aria-hidden /> Wallet connect arrives in the next build
          </Button>
          <p className="text-center text-[11px] text-muted-foreground">Not financial advice. Long-tail tokens are high risk.</p>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
