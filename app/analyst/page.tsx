import type { Metadata } from "next";
import { Suspense } from "react";
import { Heatmap } from "@/components/analyst/Heatmap";
import { MarketStrip } from "@/components/analyst/MarketStrip";
import { Screener } from "@/components/analyst/Screener";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { AppShell } from "@/components/shell/AppShell";

export const metadata: Metadata = {
  title: "Analyst · Tailswipe",
  description: "Screen every Solana asset, from memecoins to tokenized stocks, ETFs and commodities.",
};

/** Analyst mode: market strip, screener (with compare and CSV export) and category heatmap. Desktop-first tables, cards on phones. */
export default function AnalystPage() {
  return (
    <AppShell>
      <main className="mx-auto w-full max-w-[1400px] space-y-4 px-3 pt-3 pb-12 sm:px-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Analyst</h1>
          <p className="text-muted-foreground text-sm">
            Every Solana asset in one screen: memecoins, tokenized stocks, ETFs and commodities, each with its
            Safety or Quality score.
          </p>
        </div>
        <MarketStrip />
        {/* The screener keeps its filters in the URL (useSearchParams), so it renders inside Suspense. */}
        <Suspense fallback={<div className="bg-muted/40 h-96 animate-pulse rounded-2xl" aria-hidden />}>
          <Screener />
        </Suspense>
        <Heatmap />
        <footer className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span>
            Not financial advice. Tokenized stocks are tokens from their issuer, not the shares themselves.
          </span>
          <CoinGeckoAttribution />
        </footer>
      </main>
    </AppShell>
  );
}
