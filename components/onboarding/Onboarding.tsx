"use client";

import { ArrowLeft, ArrowRight, ArrowUp, ShieldAlert, ShieldCheck, ShieldX, Wallet } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { CurrencySelect } from "@/components/CurrencySelect";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { updateSettings, useSettings } from "@/lib/client/settings";
import { cn } from "@/lib/utils";

const noop = () => () => {};

const SLIDES = [
  {
    title: "Swipe the long tail",
    body: (
      <ul className="space-y-3 text-sm">
        <li className="flex items-center gap-3">
          <Key>
            <ArrowLeft className="size-4" />
          </Key>{" "}
          Swipe left to skip
        </li>
        <li className="flex items-center gap-3">
          <Key>
            <ArrowRight className="size-4" />
          </Key>{" "}
          Swipe right to buy a little (you always confirm)
        </li>
        <li className="flex items-center gap-3">
          <Key>
            <ArrowUp className="size-4" />
          </Key>{" "}
          Swipe up for details and the chart
        </li>
      </ul>
    ),
  },
  {
    title: "Every card has a safety badge",
    body: (
      <ul className="space-y-3 text-sm">
        <li className="flex items-start gap-3">
          <ShieldCheck className="text-safe mt-0.5 size-5 shrink-0" />{" "}
          <span>
            <b>Safer</b>: passes our checks. Still risky: these are new tokens.
          </span>
        </li>
        <li className="flex items-start gap-3">
          <ShieldAlert className="text-warn mt-0.5 size-5 shrink-0" />{" "}
          <span>
            <b>Caution</b>: something to watch, like thin liquidity or a very new pool.
          </span>
        </li>
        <li className="flex items-start gap-3">
          <ShieldX className="text-danger mt-0.5 size-5 shrink-0" />{" "}
          <span>
            <b>High risk</b>: red flags like a freezable token. Hidden unless you turn them on.
          </span>
        </li>
        <li className="text-muted-foreground text-xs">
          Built from CoinGecko onchain data. Tap any card to see exactly why.
        </li>
      </ul>
    ),
  },
  {
    title: "Your wallet, your call",
    body: (
      <div className="space-y-4 text-sm">
        <p className="flex items-start gap-3">
          <Wallet className="text-sol-teal mt-0.5 size-5 shrink-0" />
          Buys start at $1 and run through Jupiter. Your wallet asks you to approve every one, and Tailswipe
          never holds your funds.
        </p>
        <div className="bg-muted/60 flex items-center justify-between gap-3 rounded-xl p-3">
          <span>Show prices in</span>
          <CurrencySelect className="w-[96px]" />
        </div>
        <p className="text-muted-foreground text-xs">
          Not financial advice. Only spend what you can afford to lose.
        </p>
      </div>
    ),
  },
];

function Key({ children }: { children: React.ReactNode }) {
  return (
    <span className="bg-muted grid size-8 shrink-0 place-items-center rounded-lg" aria-hidden>
      {children}
    </span>
  );
}

/** First-visit intro. Opens only after hydration so returning users never see a flash. */
export function Onboarding() {
  const { onboarded } = useSettings();
  const hydrated = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const [i, setI] = useState(0);
  const open = hydrated && !onboarded;
  const done = () => {
    updateSettings({ onboarded: true });
    setI(0);
  };
  const slide = SLIDES[i]!;
  const last = i === SLIDES.length - 1;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && done()}>
      <DialogContent className="max-w-sm">
        <DialogTitle>{slide.title}</DialogTitle>
        <DialogDescription className="sr-only">
          Intro step {i + 1} of {SLIDES.length}
        </DialogDescription>
        <div className="min-h-44">{slide.body}</div>
        <div className="flex items-center justify-between">
          <div className="flex gap-1.5" aria-hidden>
            {SLIDES.map((_, j) => (
              <span
                key={j}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  j === i ? "bg-foreground w-5" : "bg-muted-foreground/40 w-1.5",
                )}
              />
            ))}
          </div>
          <div className="flex gap-2">
            {!last && (
              <Button variant="ghost" onClick={done}>
                Skip
              </Button>
            )}
            <Button onClick={() => (last ? done() : setI(i + 1))}>{last ? "Start swiping" : "Next"}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
