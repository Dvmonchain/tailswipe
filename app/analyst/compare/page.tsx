import type { Metadata } from "next";
import { Suspense } from "react";
import { CompareScreen } from "@/components/analyst/CompareScreen";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { AppShell } from "@/components/shell/AppShell";

export const metadata: Metadata = {
  title: "Compare · Tailswipe",
  description: "Up to 3 Solana assets side by side: price change, liquidity, volume and scores.",
};

/** Compare up to 3 assets picked in the screener (ids in the URL). */
export default function ComparePage() {
  return (
    <AppShell>
      <main className="mx-auto w-full max-w-[1100px] space-y-4 px-3 pt-3 pb-12 sm:px-4">
        {/* Reads ids and range from the URL (useSearchParams), so it renders inside Suspense. */}
        <Suspense fallback={<div className="bg-muted/40 h-96 animate-pulse rounded-2xl" aria-hidden />}>
          <CompareScreen />
        </Suspense>
        <footer className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span>Not financial advice. Past price changes say nothing about future ones.</span>
          <CoinGeckoAttribution />
        </footer>
      </main>
    </AppShell>
  );
}
