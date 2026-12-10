"use client";

import { Eye, Landmark, RefreshCw, ShieldOff, Snowflake, Sparkles, WifiOff } from "lucide-react";
import { ASSET_TAB_LABEL, type AssetTab } from "@/lib/assets/types";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/client/api";
import { FEED_MODE_LABEL, type FeedMode } from "@/lib/feed/types";

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-border bg-card/60 flex h-full flex-col items-center justify-center gap-4 rounded-3xl border border-dashed p-8 text-center">
      {children}
    </div>
  );
}

/** "Cooling down — fresh cards in 10s" with a live countdown. */
export function CoolingDown({ seconds = 10 }: { seconds?: number }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    const id = setInterval(() => setLeft((s) => (s > 1 ? s - 1 : seconds)), 1000);
    return () => clearInterval(id);
  }, [seconds]);
  return (
    <Frame>
      <Snowflake aria-hidden className="text-sol-teal size-10" />
      <div role="status" aria-live="polite">
        <p className="text-lg font-semibold">Cooling down</p>
        <p className="text-muted-foreground text-sm">
          Fresh cards in <span className="font-mono tabular-nums">{left}s</span>
        </p>
      </div>
    </Frame>
  );
}

export function FeedError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const offline = error instanceof ApiError && error.code === "NETWORK";
  const message =
    error instanceof ApiError ? error.message : "Something went wrong loading tokens. Please try again.";
  return (
    <Frame>
      {offline ? (
        <WifiOff aria-hidden className="text-muted-foreground size-10" />
      ) : (
        <RefreshCw aria-hidden className="text-muted-foreground size-10" />
      )}
      <div role="alert">
        <p className="text-lg font-semibold">{offline ? "You're offline" : "Couldn't load tokens"}</p>
        <p className="text-muted-foreground mt-1 max-w-xs text-sm">{message}</p>
      </div>
      <Button onClick={onRetry}>
        <RefreshCw aria-hidden /> Try again
      </Button>
    </Frame>
  );
}

const MODE_LABEL = FEED_MODE_LABEL;

/** First visit after a deploy: the server is still listing tokenized assets (about 20 seconds). */
/** What each tokenized-asset tab is building, in words people use ("tokenized ETFs"). */
const LOADING_NOUN: Partial<Record<AssetTab, string>> = {
  stock: "tokenized stocks",
  etf: "tokenized ETFs",
  commodity: "tokenized commodities",
  pre_ipo: "pre-IPO tokens",
};

export function RwaLoading({ assetClass }: { assetClass: AssetTab }) {
  const noun = LOADING_NOUN[assetClass] ?? "tokenized assets";
  return (
    <Frame>
      <Landmark aria-hidden className="text-honey size-10 animate-pulse" />
      <div role="status" aria-live="polite">
        <p className="text-lg font-semibold">Loading {noun}…</p>
        <p className="text-muted-foreground mt-1 max-w-xs text-sm">
          Finding every one on Solana and checking which you can buy with $1. The first visit can take up to a
          minute; after that it&apos;s instant.
        </p>
      </div>
    </Frame>
  );
}

/**
 * A tokenized-asset tab where nothing can be bought on Solana right now. Explains why instead of
 * showing an empty deck, and offers the view-only list (watchlist and details still work).
 */
export function NoBuyableYet({
  assetClass,
  viewOnly,
  onShowViewOnly,
}: {
  assetClass: AssetTab;
  viewOnly: number;
  onShowViewOnly: () => void;
}) {
  const label = ASSET_TAB_LABEL[assetClass].toLowerCase();
  return (
    <Frame>
      <Landmark aria-hidden className="text-honey size-10" />
      <div>
        <p className="text-lg font-semibold">No {label} you can buy on Solana right now</p>
        <p className="text-muted-foreground mt-1 max-w-xs text-sm text-pretty">
          Before showing a Buy button we test a real $1 buy on Solana for every token. Right now none of the{" "}
          {label} here pass: either Jupiter has no market for them yet, or the issuer only lets approved (KYC)
          wallets hold them.
        </p>
      </div>
      {viewOnly > 0 && (
        <Button onClick={onShowViewOnly}>
          <Eye aria-hidden /> Show {viewOnly} view-only asset{viewOnly === 1 ? "" : "s"}
        </Button>
      )}
    </Frame>
  );
}

export function FeedEmpty({
  mode,
  hiddenRisky,
  showRisky,
  onShowRisky,
  onHideRisky,
  onSwitchMode,
  onStartOver,
}: {
  mode: FeedMode;
  hiddenRisky: number;
  /** High-risk only mode (the deck's Risky switch). */
  showRisky: boolean;
  onShowRisky: () => void;
  onHideRisky: () => void;
  onSwitchMode: (m: FeedMode) => void;
  onStartOver: () => void;
}) {
  return (
    <Frame>
      <Sparkles aria-hidden className="text-safe size-10" />
      <div>
        <p className="text-lg font-semibold">
          {showRisky
            ? `No more high-risk tokens in ${MODE_LABEL[mode]}`
            : `You're all caught up on ${MODE_LABEL[mode]}`}
        </p>
        <p className="text-muted-foreground mt-1 max-w-xs text-sm">
          {showRisky
            ? "You're viewing high-risk tokens only. Switch back to see safer and caution tokens."
            : !showRisky && hiddenRisky > 0
              ? `${hiddenRisky} high-risk token${hiddenRisky === 1 ? " was" : "s were"} hidden to keep you safe.`
              : "New cards show up as the market moves. Check back in a minute."}
        </p>
      </div>
      <div className="flex w-full max-w-xs flex-col gap-2">
        {showRisky && <Button onClick={onHideRisky}>Back to safer + caution</Button>}
        {!showRisky && mode !== "safer" && (mode === "trending" || mode === "fresh") && (
          <Button onClick={() => onSwitchMode("safer")}>Browse Safer picks</Button>
        )}
        {!showRisky && mode !== "liquid" && (mode === "movers" || mode === "newest") && (
          <Button onClick={() => onSwitchMode("liquid")}>Browse Most liquid</Button>
        )}
        <Button variant="outline" onClick={onStartOver}>
          Start over
        </Button>
        {!showRisky && hiddenRisky > 0 && (
          <Button variant="ghost" onClick={onShowRisky} className="text-danger">
            <ShieldOff aria-hidden /> See high-risk tokens only
          </Button>
        )}
      </div>
    </Frame>
  );
}
