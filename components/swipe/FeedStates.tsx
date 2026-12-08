"use client";

import { Landmark, Lock, RefreshCw, ShieldOff, Snowflake, Sparkles, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/client/api";
import { FEED_MODE_LABEL, type FeedMode } from "@/lib/feed/types";

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 rounded-3xl border border-dashed border-border bg-card/60 p-8 text-center">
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
      <Snowflake aria-hidden className="size-10 text-sol-teal" />
      <div role="status" aria-live="polite">
        <p className="text-lg font-semibold">Cooling down</p>
        <p className="text-sm text-muted-foreground">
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
        <WifiOff aria-hidden className="size-10 text-muted-foreground" />
      ) : (
        <RefreshCw aria-hidden className="size-10 text-muted-foreground" />
      )}
      <div role="alert">
        <p className="text-lg font-semibold">{offline ? "You're offline" : "Couldn't load tokens"}</p>
        <p className="mt-1 max-w-xs text-sm text-muted-foreground">{message}</p>
      </div>
      <Button onClick={onRetry}>
        <RefreshCw aria-hidden /> Try again
      </Button>
    </Frame>
  );
}

const MODE_LABEL = FEED_MODE_LABEL;

/** First visit after a deploy: the server is still listing tokenized assets (about 20 seconds). */
export function RwaLoading() {
  return (
    <Frame>
      <Landmark aria-hidden className="size-10 animate-pulse text-honey" />
      <div role="status" aria-live="polite">
        <p className="text-lg font-semibold">Loading tokenized stocks…</p>
        <p className="mt-1 max-w-xs text-sm text-muted-foreground">
          Checking every tokenized stock, ETF and commodity on Solana. This takes a few seconds the first time.
        </p>
      </div>
    </Frame>
  );
}

/** A feed that needs CoinGecko's paid plan when the server runs on the free Demo key. */
export function PlanRequired() {
  return (
    <Frame>
      <Lock aria-hidden className="size-10 text-muted-foreground" />
      <div>
        <p className="text-lg font-semibold">Available with CoinGecko Pro</p>
        <p className="mt-1 max-w-xs text-sm text-muted-foreground">
          This list uses CoinGecko data that needs a paid plan. Try Top movers or Most liquid.
        </p>
      </div>
    </Frame>
  );
}

export function FeedEmpty({
  mode,
  hiddenRisky,
  showRisky,
  onShowRisky,
  onSwitchMode,
  onStartOver,
}: {
  mode: FeedMode;
  hiddenRisky: number;
  showRisky: boolean;
  onShowRisky: () => void;
  onSwitchMode: (m: FeedMode) => void;
  onStartOver: () => void;
}) {
  return (
    <Frame>
      <Sparkles aria-hidden className="size-10 text-safe" />
      <div>
        <p className="text-lg font-semibold">You&apos;re all caught up on {MODE_LABEL[mode]}</p>
        <p className="mt-1 max-w-xs text-sm text-muted-foreground">
          {!showRisky && hiddenRisky > 0
            ? `${hiddenRisky} high-risk token${hiddenRisky === 1 ? " was" : "s were"} hidden to keep you safe.`
            : "New cards show up as the market moves. Check back in a minute."}
        </p>
      </div>
      <div className="flex w-full max-w-xs flex-col gap-2">
        {mode !== "safer" && (mode === "trending" || mode === "fresh") && (
          <Button onClick={() => onSwitchMode("safer")}>Browse Safer picks</Button>
        )}
        {mode !== "liquid" && (mode === "movers" || mode === "newest") && (
          <Button onClick={() => onSwitchMode("liquid")}>Browse Most liquid</Button>
        )}
        <Button variant="outline" onClick={onStartOver}>
          Start over
        </Button>
        {!showRisky && hiddenRisky > 0 && (
          <Button variant="ghost" onClick={onShowRisky} className="text-danger">
            <ShieldOff aria-hidden /> Show risky tokens
          </Button>
        )}
      </div>
    </Frame>
  );
}
