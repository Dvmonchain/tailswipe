"use client";

import { ChevronUp, X, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

/** Visible button equivalents for every swipe gesture (thumb-reachable). */
export function ActionBar({
  disabled,
  buyLabel,
  onSkip,
  onDetails,
  onBuy,
}: {
  disabled: boolean;
  buyLabel: string;
  onSkip: () => void;
  onDetails: () => void;
  onBuy: () => void;
}) {
  const base =
    "grid place-items-center rounded-full border transition active:scale-95 disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";
  return (
    <div className="flex items-center justify-center gap-5" role="group" aria-label="Card actions">
      <button
        type="button"
        onClick={onSkip}
        disabled={disabled}
        aria-label="Skip token (left arrow)"
        className={cn(base, "size-16 border-danger/40 bg-danger/10 text-danger hover:bg-danger/20")}
      >
        <X className="size-7" aria-hidden />
      </button>
      <button
        type="button"
        onClick={onDetails}
        disabled={disabled}
        aria-label="Token details (up arrow)"
        className={cn(base, "size-12 border-border bg-muted text-foreground hover:bg-muted/70")}
      >
        <ChevronUp className="size-6" aria-hidden />
      </button>
      <button
        type="button"
        onClick={onBuy}
        disabled={disabled}
        aria-label={`Buy ${buyLabel} (right arrow)`}
        className={cn(
          base,
          "h-16 min-w-16 gap-1 border-safe/50 bg-safe px-5 font-semibold text-safe-foreground hover:brightness-110",
        )}
      >
        <span className="flex items-center gap-1.5">
          <Zap className="size-5" aria-hidden />
          <span className="font-mono text-sm tabular-nums">{buyLabel}</span>
        </span>
      </button>
    </div>
  );
}
