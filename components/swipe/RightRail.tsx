"use client";

import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { useState } from "react";
import { ApiTag } from "@/components/api/ApiTag";
import { TokenDetails } from "@/components/token/TokenDetails";
import { TokenRow } from "@/components/token/TokenRow";
import type { FeedCard } from "@/lib/feed/types";
import { cn } from "@/lib/utils";

type View = "token" | "gainers" | "new" | "safer";
const VIEWS: { id: View; label: string }[] = [
  { id: "token", label: "This token" },
  { id: "gainers", label: "Gainers" },
  { id: "new", label: "Newest" },
  { id: "safer", label: "Safest" },
];

function sortFor(view: View, cards: FeedCard[]) {
  const list = [...cards];
  if (view === "gainers") return list.sort((a, b) => (b.change24hPct ?? -1e9) - (a.change24hPct ?? -1e9));
  if (view === "new") return list.sort((a, b) => (a.ageHours ?? 1e9) - (b.ageHours ?? 1e9));
  return list.sort((a, b) => b.safety.score - a.safety.score);
}

/** Desktop side panel: the top card's full breakdown, or what's moving in this feed. */
export function RightRail({ top, cards }: { top: FeedCard | null; cards: FeedCard[] }) {
  const [view, setView] = useState<View>("token");
  return (
    <aside
      className="bg-card hidden w-[clamp(320px,28vw,400px)] min-w-0 shrink-0 flex-col self-stretch overflow-hidden rounded-[28px] ring-1 ring-white/[0.06] lg:flex"
      aria-label="What's happening"
    >
      <div
        className="flex flex-wrap items-center gap-1 border-b border-white/[0.06] px-3 pt-3"
        role="tablist"
        aria-label="Side panel"
      >
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            role="tab"
            aria-selected={view === v.id}
            onClick={() => setView(v.id)}
            className={cn(
              "text-muted-foreground hover:text-foreground relative px-2.5 pb-2.5 text-sm font-semibold transition",
              view === v.id &&
                "text-foreground after:bg-honey after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full",
            )}
          >
            {v.label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4" role="tabpanel">
        {view === "token" ? (
          top ? (
            <>
              <TokenDetails card={top} />
              <ApiTag section={top.rwa ? "rwa.card" : "card.safety"} className="mt-4" />
            </>
          ) : (
            <p className="text-muted-foreground text-sm">Details appear here.</p>
          )
        ) : (
          <>
            <p className="text-muted-foreground mb-2 px-2 text-xs">
              From the tokens in this feed · tap to open
            </p>
            {sortFor(view, cards)
              .slice(0, 12)
              .map((c) => (
                <TokenRow
                  key={c.mint}
                  {...c}
                  href={c.rwa ? `/asset/${c.rwa.assetId}` : undefined}
                  level={c.safety.level}
                  figureUsd={view === "new" ? c.liquidityUsd : (c.marketCapUsd ?? c.fdvUsd)}
                  figureLabel={view === "new" ? "Liquidity" : "Market cap"}
                />
              ))}
          </>
        )}
      </div>
      <div className="flex justify-end px-4 pb-2">
        <CoinGeckoAttribution />
      </div>
      <p className="text-muted-foreground border-t border-white/[0.06] px-4 py-3 text-xs">
        Keys: <kbd>←</kbd> skip · <kbd>→</kbd> {top?.rwa ? "buy" : "snipe"} · <kbd>↑</kbd> details · <kbd>S</kbd> save · <kbd>/</kbd>{" "}
        search
      </p>
    </aside>
  );
}
