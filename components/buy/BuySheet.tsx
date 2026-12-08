"use client";

import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import {
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  ShieldAlert,
  Wallet,
  XCircle,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { SafetyBadge } from "@/components/safety/SafetyBadge";
import { TokenAvatar } from "@/components/token/TokenAvatar";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useConnectDialog } from "@/components/wallet/WalletProviders";
import { useBalances } from "@/lib/client/balances";
import { useLocalText, useMoney, useRates } from "@/lib/client/rates";
import { useSettings } from "@/lib/client/settings";
import { useBuy, useQuote } from "@/lib/client/useBuy";
import { formatMoney, lamportsToSol } from "@/lib/currency";
import type { FeedCard } from "@/lib/feed/types";
import { BUY_PRESETS_USD, MAX_BUY_USD, solscanTx, type PayToken } from "@/lib/swap/constants";
import { planBuy, type BuyProblem } from "@/lib/swap/plan";
import { cn } from "@/lib/utils";
import { EligibilityNotice } from "@/components/rwa/EligibilityNotice";

const fmtTokens = (n: number) => n.toLocaleString("en-US", { maximumSignificantDigits: 4 });

/**
 * Buy confirmation sheet. Swiping right only opens this; nothing is bought
 * until the user taps Confirm *and* approves in their wallet (D18).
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
  const { address, data: balances } = useBalances();
  const { open: openConnect } = useConnectDialog();
  const { state, buy, reset, connected } = useBuy();

  const [amountUsd, setAmountUsd] = useState<number>(defaultBuyUsd);
  const [custom, setCustom] = useState("");
  // null = not chosen yet: tokenized assets default to USDC when the wallet has some, else SOL.
  const [payChoice, setPayChoice] = useState<PayToken | null>(null);
  const isRwa = !!card?.rwa;
  const usdcAvailable = (balances?.usdcUnits ?? 0) >= 1_000_000;
  const pay: PayToken = payChoice ?? (isRwa && usdcAvailable ? "USDC" : "SOL");
  const setPay = setPayChoice;
  const [riskAck, setRiskAck] = useState(false);

  const plan = useMemo(
    () => planBuy({ amountUsd, pay, solPriceUsd: rates?.sol.priceUsd, balances: balances ?? null }),
    [amountUsd, pay, rates?.sol.priceUsd, balances],
  );
  const busy = state.step === "preparing" || state.step === "signing" || state.step === "sending";
  const done = state.step === "success" || state.step === "error";
  const quote = useQuote(card?.mint ?? null, plan, open && !busy && !done);

  // Celebrate (respecting reduced motion).
  useEffect(() => {
    if (state.step !== "success") return;
    void import("canvas-confetti").then(({ default: confetti }) =>
      confetti({ particleCount: 120, spread: 70, origin: { y: 0.7 }, disableForReducedMotion: true }),
    );
  }, [state.step]);

  if (!card) return null;

  // Jupiter only fills some tokenized stocks during US market hours.
  const marketClosed = card.rwa?.tradable === "market_closed";
  const customValid = custom === "" || (Number(custom) > 0 && Number(custom) <= MAX_BUY_USD);
  const isRed = card.safety.level === "red";
  const q = quote.data && !quote.data.problem ? quote.data : null;
  const estTokens =
    q && card.decimals != null
      ? Number(q.outAmount) / 10 ** card.decimals
      : card.priceUsd
        ? amountUsd / card.priceUsd
        : null;
  const impact = q?.priceImpactPct ?? null;
  const solCost = rates ? amountUsd / rates.sol.priceUsd : null;
  const canConfirm =
    connected && customValid && !plan.problem && (!isRed || riskAck) && !busy && !marketClosed;

  const onConfirm = () => {
    if (!connected) return openConnect();
    void buy(card, plan, { amountUsd, pay });
  };

  return (
    <Sheet open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <SheetContent side="bottom" className="mx-auto max-h-[92dvh] max-w-lg overflow-y-auto rounded-t-3xl">
        <SheetHeader>
          <div className="flex items-center gap-3 pr-8">
            <TokenAvatar src={card.imageUrl} symbol={card.symbol} size={40} />
            <div className="min-w-0 flex-1 text-left">
              <SheetTitle className="truncate">Buy {card.symbol}</SheetTitle>
              <SheetDescription className="truncate">{card.name}</SheetDescription>
            </div>
            <SafetyBadge
              level={card.safety.level}
              score={card.safety.score}
              size="sm"
              kind={card.safety.kind}
            />
          </div>
        </SheetHeader>

        {state.step === "success" ? (
          <SuccessView
            symbol={card.symbol}
            rwa={isRwa}
            tokens={
              state.outAmount && card.decimals != null ? Number(state.outAmount) / 10 ** card.decimals : null
            }
            signature={state.signature}
            onDone={() => onOpenChange(false)}
          />
        ) : state.step === "error" ? (
          <ErrorView
            message={state.message}
            signature={state.signature ?? null}
            onRetry={reset}
            onClose={() => onOpenChange(false)}
          />
        ) : (
          <>
            <div className="space-y-4 px-4">
              {isRwa && <EligibilityNotice compact />}
              {marketClosed && (
                <p className="bg-muted/60 flex items-start gap-2 rounded-xl p-3 text-sm" role="status">
                  <Clock aria-hidden className="mt-0.5 size-4 shrink-0" />
                  <span>
                    Buys open when the US market opens. Jupiter only fills {card.symbol} during US market
                    hours.
                  </span>
                </p>
              )}
              {card.safety.level !== "green" && (
                <p
                  className={cn(
                    "flex items-start gap-2 rounded-xl p-3 text-sm",
                    isRed ? "bg-danger/10 text-danger" : "bg-warn/10 text-warn",
                  )}
                >
                  <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                  <span>
                    {text(
                      card.safety.reasons.find((r) => r.tone === "bad" || r.tone === "warn")?.text ??
                        "Higher risk token",
                    )}
                  </span>
                </p>
              )}

              <fieldset disabled={busy}>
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
                    <span className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm">
                      $
                    </span>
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
                        "focus-visible:ring-ring w-full rounded-xl border bg-transparent py-2.5 pr-2 pl-5 font-mono text-sm outline-none focus-visible:ring-2",
                        customValid ? "border-border" : "border-danger",
                      )}
                      aria-invalid={!customValid}
                    />
                  </label>
                </div>
                {!customValid && (
                  <p className="text-danger mt-1 text-xs">Enter between $0.01 and ${MAX_BUY_USD}.</p>
                )}
              </fieldset>

              {connected && isRwa && !usdcAvailable && balances && (
                <p className="text-muted-foreground text-xs">
                  No USDC in your wallet, so this buy uses SOL. Jupiter swaps it in one step.
                </p>
              )}
              {connected && usdcAvailable && (
                <div className="flex items-center gap-2 text-sm" role="radiogroup" aria-label="Pay with">
                  <span className="text-muted-foreground">Pay with</span>
                  {(["SOL", "USDC"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      role="radio"
                      aria-checked={pay === t}
                      disabled={busy}
                      onClick={() => setPay(t)}
                      className={cn(
                        "rounded-full px-3 py-1 font-mono text-xs ring-1 ring-inset",
                        pay === t
                          ? "bg-foreground text-background ring-foreground"
                          : "ring-border hover:bg-muted",
                      )}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              )}

              <dl className="bg-muted/50 space-y-1.5 rounded-xl p-3 text-sm">
                <Row label="You pay">
                  {money(amountUsd)}
                  {currency !== "USD" && (
                    <span className="text-muted-foreground"> · {formatMoney(amountUsd, "USD")}</span>
                  )}
                </Row>
                {pay === "SOL" && (
                  <Row label="In SOL">{solCost === null ? "…" : `≈ ${solCost.toFixed(5)} SOL`}</Row>
                )}
                <Row label="You get (est.)">
                  {quote.isFetching && !q ? (
                    <span className="text-muted-foreground">Getting price…</span>
                  ) : estTokens === null ? (
                    "unknown"
                  ) : (
                    `≈ ${fmtTokens(estTokens)} ${card.symbol}`
                  )}
                </Row>
                {impact !== null && Math.abs(impact) >= 0.01 && (
                  <Row label="Price impact">
                    <span
                      className={cn(
                        Math.abs(impact) >= 5 ? "text-danger" : Math.abs(impact) >= 1 ? "text-warn" : "",
                      )}
                    >
                      {impact.toFixed(2)}%
                    </span>
                  </Row>
                )}
                <Row label="Route">
                  Jupiter
                  {card.rwa?.via === "rfq" ? " · market makers" : ""}
                  {q?.feeBps != null ? ` · fee ${(q.feeBps / 100).toFixed(2)}%` : " · best price"}
                </Row>
              </dl>
              <p className="text-muted-foreground -mt-2 text-right text-[11px]">Quote by Jupiter</p>
              {quote.data?.problem && <p className="text-warn text-xs">{quote.data.problem.message}</p>}
              {quote.isError && (
                <p className="text-warn text-xs">
                  {quote.error instanceof Error ? quote.error.message : "Couldn't get a live price."} You can
                  still try.
                </p>
              )}

              {(plan.problem?.kind === "INSUFFICIENT_SOL" || plan.problem?.kind === "INSUFFICIENT_USDC") &&
                address && <FundingHelp problem={plan.problem} address={address} />}

              {isRed && (
                <label className="border-danger/40 flex items-start gap-3 rounded-xl border p-3 text-sm">
                  <input
                    type="checkbox"
                    checked={riskAck}
                    onChange={(e) => setRiskAck(e.target.checked)}
                    disabled={busy}
                    className="mt-0.5 size-4 accent-[var(--color-danger)]"
                  />
                  <span>
                    I understand this token is <strong className="text-danger">high risk</strong> and I could
                    lose everything I put in.
                  </span>
                </label>
              )}
            </div>

            <SheetFooter>
              <Button
                size="lg"
                onClick={onConfirm}
                disabled={connected ? !canConfirm : busy}
                className="bg-safe text-safe-foreground hover:bg-safe/90 w-full"
              >
                {!connected ? (
                  <>
                    <Wallet aria-hidden /> Connect wallet to buy
                  </>
                ) : busy ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden />
                    {state.step === "preparing"
                      ? "Getting best price…"
                      : state.step === "signing"
                        ? "Approve in your wallet…"
                        : "Sending to Solana…"}
                  </>
                ) : marketClosed ? (
                  <>
                    <Clock aria-hidden /> Opens with the US market
                  </>
                ) : plan.problem?.kind === "NO_PRICE" ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden /> Loading SOL price…
                  </>
                ) : (
                  <>
                    <Zap aria-hidden /> Buy {money(amountUsd, { whole: true })} of {card.symbol}
                  </>
                )}
              </Button>
              <p className="text-muted-foreground text-center text-[11px]">
                You&apos;ll approve this in your wallet. Not financial advice.{" "}
                {isRwa
                  ? "A tokenized stock is a token from its issuer, not the share itself."
                  : "Long-tail tokens are high risk."}
              </p>
              <CoinGeckoAttribution className="justify-center" />
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-mono tabular-nums">{children}</dd>
    </div>
  );
}

function FundingHelp({ problem, address }: { problem: BuyProblem; address: string }) {
  let msg: string;
  if (problem.kind === "INSUFFICIENT_SOL") {
    msg = `You need about ${lamportsToSol(problem.needLamports).toFixed(4)} SOL (this includes ~0.003 SOL for network fees and the new token account). You have ${lamportsToSol(problem.haveLamports).toFixed(4)} SOL.`;
  } else if (problem.kind === "INSUFFICIENT_USDC") {
    msg = `You have ${(problem.haveUnits / 1e6).toFixed(2)} USDC. Pick a smaller amount or pay with SOL.`;
  } else {
    return null;
  }
  return (
    <div className="border-warn/40 bg-warn/5 space-y-2 rounded-xl border p-3 text-sm">
      <p className="text-warn font-medium">
        {problem.kind === "INSUFFICIENT_SOL" ? "Add SOL to buy" : "Not enough USDC"}
      </p>
      <p className="text-muted-foreground">{msg}</p>
      {problem.kind === "INSUFFICIENT_SOL" && (
        <>
          <p className="text-muted-foreground">
            Send SOL to your wallet from an exchange or another wallet, or use your wallet&apos;s Buy button.
          </p>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              void navigator.clipboard.writeText(address).then(() => toast("Wallet address copied"))
            }
          >
            <Copy aria-hidden /> Copy my address
          </Button>
        </>
      )}
    </div>
  );
}

function SuccessView({
  symbol,
  rwa,
  tokens,
  signature,
  onDone,
}: {
  symbol: string;
  /** Tokenized stocks are bought, memecoins are sniped. */
  rwa: boolean;
  tokens: number | null;
  signature: string;
  onDone: () => void;
}) {
  return (
    <div className="space-y-4 px-4 pb-6 text-center" role="status">
      <CheckCircle2 className="text-safe mx-auto size-12" aria-hidden />
      <div>
        <p className="text-lg font-semibold">{rwa ? `You bought ${symbol}!` : `You sniped ${symbol}!`}</p>
        {tokens !== null && (
          <p className="text-muted-foreground">
            ≈ {fmtTokens(tokens)} {symbol} is in your wallet.
          </p>
        )}
      </div>
      <a
        href={solscanTx(signature)}
        target="_blank"
        rel="noreferrer"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm underline underline-offset-4"
      >
        View on Solscan <ExternalLink className="size-3.5" aria-hidden />
      </a>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" asChild>
          <Link href="/wallet">My Snipes</Link>
        </Button>
        <Button onClick={onDone} className="bg-safe text-safe-foreground hover:bg-safe/90">
          Keep swiping
        </Button>
      </div>
    </div>
  );
}

function ErrorView({
  message,
  signature,
  onRetry,
  onClose,
}: {
  message: string;
  signature: string | null;
  onRetry: () => void;
  onClose: () => void;
}) {
  return (
    <div className="space-y-4 px-4 pb-6 text-center" role="alert">
      <XCircle className="text-danger mx-auto size-12" aria-hidden />
      <p className="font-medium">{message}</p>
      {signature && (
        <a
          href={solscanTx(signature)}
          target="_blank"
          rel="noreferrer"
          className="text-muted-foreground inline-flex items-center gap-1 text-sm underline underline-offset-4"
        >
          Check on Solscan <ExternalLink className="size-3.5" aria-hidden />
        </a>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
        <Button onClick={onRetry}>Try again</Button>
      </div>
    </div>
  );
}
