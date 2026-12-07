"use client";

import { Link2, Share2 } from "lucide-react";
import { useId } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { blinkPath } from "@/lib/blinks/action";
import { track } from "@/lib/client/track";
import type { SafetyLevel } from "@/lib/safety/score";
import { cn } from "@/lib/utils";

export interface Shareable {
  mint: string;
  poolAddress: string;
  symbol: string;
  safety: { score: number; level: SafetyLevel };
}

/** A Blink link: opens this token's card with Buy $1 / $5 / $10 in any Blink-ready app or wallet. */
export const blinkLink = (origin: string, mint: string) =>
  `https://dial.to/?action=solana-action:${encodeURIComponent(`${origin}${blinkPath(mint)}`)}`;

/**
 * Share a token. Safer and caution tokens share as a Blink, so friends can buy with their own
 * wallet; red tokens never become Blinks and share as a plain page link instead.
 */
export async function shareToken(c: Shareable) {
  const origin = window.location.origin;
  const blink = c.safety.level !== "red";
  const url = blink ? blinkLink(origin, c.mint) : `${origin}/token/${c.mint}?pool=${c.poolAddress}`;
  const text = blink
    ? `$${c.symbol} on Tailswipe · safety ${c.safety.score}/100. Buy $1, $5 or $10 with your own wallet:`
    : `$${c.symbol} on Tailswipe · safety ${c.safety.score}/100 (high risk).`;
  track("share");
  try {
    if (navigator.share) {
      await navigator.share({ title: `$${c.symbol} on Tailswipe`, text, url });
      return;
    }
    await navigator.clipboard.writeText(url);
    toast(blink ? "Blink link copied" : "Link copied", {
      description: blink
        ? "Friends open it, connect their own wallet and buy $1, $5 or $10."
        : "High-risk tokens can't be shared as Blinks, so this is a plain link.",
    });
  } catch (e) {
    if ((e as Error)?.name !== "AbortError") toast.error("Couldn't share the link");
  }
}

export async function copyBlink(c: Shareable) {
  track("share");
  try {
    await navigator.clipboard.writeText(blinkLink(window.location.origin, c.mint));
    toast("Blink link copied", {
      description: "Friends open it, connect their own wallet and buy $1, $5 or $10.",
    });
  } catch {
    toast.error("Couldn't copy the link");
  }
}

/** "Share this card" row, for the details sheet and the desktop side panel. */
export function ShareCard({ card, className }: { card: Shareable; className?: string }) {
  const blink = card.safety.level !== "red";
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={cn("rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/[0.06]", className)}
    >
      <h3 id={id} className="text-sm font-semibold">
        Share this card
      </h3>
      <p className="text-muted-foreground mt-1 text-sm">
        {blink
          ? "Sends a Blink link: friends open it, connect their own wallet and buy $1, $5 or $10 with the same safety rules."
          : "High-risk tokens can't be shared as Blinks. You can still share a link to this page."}
      </p>
      <div className="mt-3 flex gap-2">
        <Button
          onClick={() => void shareToken(card)}
          className="bg-honey text-honey-foreground hover:bg-honey rounded-full font-bold hover:brightness-110"
        >
          <Share2 aria-hidden /> Share
        </Button>
        {blink && (
          <Button variant="outline" className="rounded-full" onClick={() => void copyBlink(card)}>
            <Link2 aria-hidden /> Copy Blink link
          </Button>
        )}
      </div>
    </section>
  );
}
