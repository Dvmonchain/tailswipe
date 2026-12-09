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
import { useBuy, useQuote, useWalletCheck } from "@/lib/client/useBuy";
import { useWalletShell } from "@/lib/client/wallet";
import {
  buyBlock,
  ELIGIBILITY_LINE,
  MAX_RWA_IMPACT_PCT,
  receiveLine,
  tokenFootnote,
  uiAmount,
} from "@/lib/rwa/buyUi";
import { SIM_PROBLEM } from "@/lib/swap/errors";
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
  const { walletName } = useWalletShell();

  const [amountUsd, setAmountUsd] = useState<number>(defaultBuyUsd);
  const [custom, setCustom] = useState("");
  // null = not chosen yet: tokenized assets pay with USDC; SOL is the fallback when the wallet has
  // no USDC and Jupiter routes SOL for this token (it doesn't for Ondo tokens: USDC only).
  const [payChoice, setPayChoice] = useState<PayToken | null>(null);
  const isRwa = !!card?.rwa;
  const usdcAvailable = (balances?.usdcUnits ?? 0) >= 1_000_000;
  const payWith = card?.rwa?.payWith ?? [];
  // Not checked yet (empty list): both are offered and the live quote decides.
  const solRoutes = !isRwa || payWith.length === 0 || payWith.includes("SOL");
  const usdcOnly = isRwa && !solRoutes;
  const pay: PayToken =
    payChoice ?? (isRwa ? (usdcAvailable || !solRoutes || (connected && !balances) ? "USDC" : "SOL") : "SOL");
  const setPay = setPayChoice;
  const [riskAck, setRiskAck] = useState(false);

  const plan = useMemo(
    () => planBuy({ amountUsd, pay, solPriceUsd: rates?.sol.priceUsd, balances: balances ?? null }),
    [amountUsd, pay, rates?.sol.priceUsd, balances],
  );
  const busy = state.step === "preparing" || state.step === "signing" || state.step === "sending";
  const done = state.step === "success" || state.step === "error";
  const quote = useQuote(card?.mint ?? null, plan, open && !busy && !done);
  // Tokenized assets: test-run this wallet's own transaction on Solana before Confirm.
  const walletCheck = useWalletCheck(
    card?.mint ?? null,
    plan,
    address ?? null,
    open && isRwa && connected && !busy && !done,
  );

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
  const multiplier = card.rwa?.uiMultiplier ?? 1;
  const estTokens =
    q && card.decimals != null
      ? uiAmount(q.outAmount, card.decimals, multiplier)
      : card.priceUsd
        ? amountUsd / card.priceUsd
        : null;
  const impact = q?.priceImpactPct ?? null;
  // Tokenized assets: refuse a buy that moves the price more than 3%.
  const impactTooHigh = isRwa && impact !== null && Math.abs(impact) > MAX_RWA_IMPACT_PCT;
  const block = card.rwa ? buyBlock(card.rwa) : null;
  const wc = walletCheck.data ?? null;
  const walletBlocked =
    wc?.problem?.code === SIM_PROBLEM.restricted || wc?.problem?.code === SIM_PROBLEM.failed;
  const receive =
    isRwa && estTokens !== null && card.rwa
      ? receiveLine({
          tokens: estTokens,
          symbol: card.symbol,
          assetClass: card.assetClass ?? "other",
          underlying: card.rwa.underlying,
          underlyingName: card.rwa.underlyingName,
          tokenPriceUsd: card.priceUsd,
          referencePriceUsd: card.rwa.referencePriceUsd,
        })
      : null;
  const transferFeeBps = card.rwa?.transferFeeBps ?? 0;
  const solCost = rates ? amountUsd / rates.sol.priceUsd : null;
  const needsUsdc = usdcOnly && connected && !!balances && !usdcAvailable;
  const canConfirm =
    connected &&
    customValid &&
    !plan.problem &&
    (!isRed || riskAck) &&
    !busy &&
    !marketClosed &&
    !block &&
    !impactTooHigh &&
    !walletBlocked &&
    !needsUsdc;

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
            walletName={walletName}
            tokens={
              state.outAmount && card.decimals != null
                ? uiAmount(state.outAmount, card.decimals, multiplier)
                : null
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
              {block && (
                <p
                  className="bg-warn/10 text-warn flex items-start gap-2 rounded-xl p-3 text-sm"
                  role="status"
                >
                  <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                  <span>
                    <strong>{block.label}.</strong> {block.reason}
                    {block.accessUrl && (
                      <>
                        {" "}
                        <a
                          href={block.accessUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="underline underline-offset-2"
                        >
                          How to get access
                        </a>
                      </>
                    )}
                  </span>
                </p>
              )}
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

              {connected && isRwa && !usdcAvailable && balances && solRoutes && (
                <p className="text-muted-foreground text-xs">
                  No USDC in your wallet, so this buy uses SOL. Jupiter swaps it in one step.
                </p>
              )}
              {needsUsdc && (
                <p className="border-warn/40 bg-warn/5 text-warn rounded-xl border p-3 text-sm">
                  {card.symbol} can only be bought with USDC, and your wallet has less than 1 USDC. Add USDC
                  to your wallet to buy it.
                </p>
              )}
              {connected && (isRwa ? usdcAvailable && solRoutes : usdcAvailable) && (
                <div className="flex items-center gap-2 text-sm" role="radiogroup" aria-label="Pay with">
                  <span className="text-muted-foreground">Pay with</span>
                  {(isRwa ? (["USDC", "SOL"] as const) : (["SOL", "USDC"] as const)).map((t) => (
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
                <Row label={isRwa ? "You receive (est.)" : "You get (est.)"}>
                  {quote.isFetching && !q ? (
                    <span className="text-muted-foreground">Getting price…</span>
                  ) : estTokens === null ? (
                    "unknown"
                  ) : receive ? (
                    <>
                      {receive.tokens}
                      {receive.underlying && (
                        <span className="text-muted-foreground block text-xs">{receive.underlying}</span>
                      )}
                    </>
                  ) : (
                    `≈ ${fmtTokens(estTokens)} ${card.symbol}`
                  )}
                </Row>
                {impact !== null && Math.abs(impact) >= 0.01 && (
                  <Row label="Price impact">
                    <span
                      className={cn(
                        Math.abs(impact) >= 5 || impactTooHigh
                          ? "text-danger"
                          : Math.abs(impact) >= 1
                            ? "text-warn"
                            : "",
                      )}
                    >
                      {impact.toFixed(2)}%
                    </span>
                  </Row>
                )}
                <Row label={isRwa ? "Fees" : "Route"}>
                  Jupiter
                  {card.rwa?.via === "rfq" ? " · market makers" : ""}
                  {q?.feeBps != null ? ` · fee ${(q.feeBps / 100).toFixed(2)}%` : " · best price"}
                  {transferFeeBps > 0 && (
                    <span className="text-muted-foreground block text-xs">
                      + issuer transfer fee {(transferFeeBps / 100).toFixed(2)}%
                    </span>
                  )}
                </Row>
                <p className="text-muted-foreground text-right text-[11px]">Quote by Jupiter</p>
                {isRwa && card.rwa?.referencePriceUsd != null && (
                  <>
                    <Row label="Reference price">
                      {money(card.rwa.referencePriceUsd)}
                      <span className="text-muted-foreground block text-xs">
                        average across tokenized {card.rwa.underlying}
                      </span>
                    </Row>
                    <p className="text-muted-foreground text-right text-[11px]">Data by CoinGecko API</p>
                  </>
                )}
              </dl>
              {impactTooHigh && (
                <p className="bg-danger/10 text-danger rounded-xl p-3 text-sm" role="alert">
                  Price impact is {Math.abs(impact!).toFixed(2)}%, above our {MAX_RWA_IMPACT_PCT}% limit for
                  tokenized assets: you&apos;d pay well over the market price. Try a smaller amount or later.
                </p>
              )}
              {isRwa && connected && !block && !plan.problem && (
                <WalletCheckLine
                  loading={walletCheck.isFetching && !wc}
                  passed={wc?.simulated === true}
                  problem={wc?.problem?.message ?? null}
                />
              )}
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
                ) : block ? (
                  <>{block.label}</>
                ) : marketClosed ? (
                  <>
                    <Clock aria-hidden /> Opens with the US market
                  </>
                ) : impactTooHigh ? (
                  <>Price impact too high</>
                ) : walletBlocked ? (
                  <>Can&apos;t buy with this wallet</>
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
              <p className="text-muted-foreground text-center text-[11px] text-balance">
                You&apos;ll approve this in your wallet. Not financial advice.{" "}
                {isRwa && card.rwa
                  ? tokenFootnote({
                      assetClass: card.assetClass ?? "other",
                      issuerName: card.rwa.issuerName,
                      underlyingName: card.rwa.underlyingName,
                    })
                  : "Long-tail tokens are high risk."}
              </p>
              {isRwa && (
                <p className="text-muted-foreground text-center text-[11px] text-balance">
                  {ELIGIBILITY_LINE}
                </p>
              )}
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

function WalletCheckLine({
  loading,
  passed,
  problem,
}: {
  loading: boolean;
  passed: boolean;
  problem: string | null;
}) {
  if (loading) {
    return (
      <p className="text-muted-foreground flex items-center gap-2 text-xs" role="status">
        <Loader2 className="size-3.5 animate-spin" aria-hidden /> Test-running this buy with your wallet…
      </p>
    );
  }
  if (problem) {
    return (
      <p className="bg-warn/10 text-warn rounded-xl p-3 text-sm" role="alert">
        {problem}
      </p>
    );
  }
  if (passed) {
    return (
      <p className="text-safe flex items-center gap-2 text-xs" role="status">
        <CheckCircle2 className="size-3.5" aria-hidden /> Test run passed for your wallet on Solana (nothing
        sent).
      </p>
    );
  }
  return null;
}

function SuccessView({
  symbol,
  rwa,
  walletName,
  tokens,
  signature,
  onDone,
}: {
  symbol: string;
  /** Tokenized stocks are bought, memecoins are sniped. */
  rwa: boolean;
  walletName: string | null;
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
            {rwa ? "You received" : ""} ≈ {fmtTokens(tokens)} {symbol}
            {rwa ? "." : " is in your wallet."}
          </p>
        )}
        {rwa && <p className="text-muted-foreground">Now in your {walletName ?? "Solana"} wallet.</p>}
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
