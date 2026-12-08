"use client";

import { Ban, ChevronUp, ShoppingBag, Star, X, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

/** Visible, thumb-reachable equivalents for every swipe gesture. */
export function ActionBar({
  disabled,
  buyLabel,
  verb = "Snipe",
  saved,
  onSkip,
  onSave,
  onDetails,
  onBuy,
  blocked = null,
}: {
  disabled: boolean;
  buyLabel: string;
  /** "Snipe" for memecoins, "Buy" for tokenized stocks and other real-world assets. */
  verb?: "Snipe" | "Buy";
  saved: boolean;
  onSkip: () => void;
  onSave: () => void;
  onDetails: () => void;
  onBuy: () => void;
  /** Tokenized asset that can't be bought now: the buy button is disabled and says why. */
  blocked?: string | null;
}) {
  const base =
    "grid place-items-center rounded-full transition active:scale-90 disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";
  return (
    <div className="flex items-center justify-center gap-3 sm:gap-4" role="group" aria-label="Card actions">
      <button
        type="button"
        onClick={onSkip}
        disabled={disabled}
        aria-label="Skip token (left arrow)"
        className={cn(base, "size-[60px] bg-surface text-danger ring-1 ring-danger/30 hover:bg-danger/15")}
      >
        <X className="size-7" strokeWidth={2.6} aria-hidden />
      </button>
      <button
        type="button"
        onClick={onSave}
        disabled={disabled}
        aria-pressed={saved}
        aria-label={saved ? "Remove from watchlist (S)" : "Save to watchlist (S)"}
        className={cn(
          base,
          "size-12 bg-surface ring-1 ring-white/10 hover:bg-white/10",
          saved ? "text-honey" : "text-muted-foreground",
        )}
      >
        <Star className={cn("size-5", saved && "fill-current")} aria-hidden />
      </button>
      <button
        type="button"
        onClick={onDetails}
        disabled={disabled}
        aria-label="Token details (up arrow)"
        className={cn(base, "size-12 bg-surface text-foreground ring-1 ring-white/10 hover:bg-white/10")}
      >
        <ChevronUp className="size-6" aria-hidden />
      </button>
      {blocked ? (
        <button
          type="button"
          disabled
          aria-label={`${blocked}: can't be bought on Solana right now`}
          className={cn(
            base,
            "h-[60px] w-[172px] max-[380px]:w-[148px] bg-surface px-4 text-sm font-bold text-muted-foreground ring-1 ring-white/10 disabled:opacity-100",
          )}
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <Ban className="size-4 shrink-0" aria-hidden />
            <span className="leading-tight">{blocked}</span>
          </span>
        </button>
      ) : (
      <button
        type="button"
        onClick={onBuy}
        disabled={disabled}
        aria-label={`${verb} ${buyLabel}: buy (right arrow)`}
        className={cn(
          base,
          "h-[60px] w-[172px] max-[380px]:w-[148px] bg-gradient-to-b from-honey to-honey-deep px-5 font-extrabold text-honey-foreground shadow-[0_8px_30px_-6px_var(--honey)] hover:brightness-110",
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {verb === "Buy" ? (
            <ShoppingBag className="size-5" aria-hidden />
          ) : (
            <Zap className="size-5 fill-current" aria-hidden />
          )}
          <span className="text-[15px] tracking-tight">{verb}</span>
          <span className="truncate font-mono text-sm tabular-nums opacity-80">{buyLabel}</span>
        </span>
      </button>
      )}
    </div>
  );
}
