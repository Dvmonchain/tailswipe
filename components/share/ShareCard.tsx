"use client";

import { Link2 } from "lucide-react";
import { useId } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { blinkLink, type Shareable } from "./shareContent";
import { ShareMenu } from "./ShareMenu";
import { track } from "@/lib/client/track";
import { cn } from "@/lib/utils";

export { blinkLink, shareContent, type Shareable } from "./shareContent";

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
    <ShareMenu
      card={card}
      side="right"
      anchor={(trigger) => (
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
            {trigger}
            {blink && (
              <Button variant="outline" className="rounded-full" onClick={() => void copyBlink(card)}>
                <Link2 aria-hidden /> Copy Blink link
              </Button>
            )}
          </div>
        </section>
      )}
    />
  );
}
