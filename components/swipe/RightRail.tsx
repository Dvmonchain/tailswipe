"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { ApiTag } from "@/components/api/ApiTag";
import { TokenDetails } from "@/components/token/TokenDetails";
import { TokenRow } from "@/components/token/TokenRow";
import { assetHref } from "@/lib/assets/links";
import type { SortKey } from "@/lib/assets/query";
import type { AssetRow, AssetTab } from "@/lib/assets/types";
import { fetchJson } from "@/lib/client/api";
import { useSettings } from "@/lib/client/settings";
import type { FeedCard } from "@/lib/feed/types";
import { arrivalText } from "@/lib/rwa/listedSince";
import { cn } from "@/lib/utils";

type View = "token" | "gainers" | "new" | "safer";
type ListView = Exclude<View, "token">;
const VIEWS: { id: View; label: string }[] = [
  { id: "token", label: "This token" },
  { id: "gainers", label: "Gainers" },
  { id: "new", label: "Newest" },
  { id: "safer", label: "Safest" },
];
/** How each list is ranked on the server (the Analyst screener's sort keys). */
const SORT: Record<ListView, SortKey> = { gainers: "change24h", new: "newest", safer: "score" };
const LIST_SIZE = 50;
/** "Top 50 of 1,123 tokenized stocks" */
const NOUN: Record<AssetTab, string> = {
  all: "Solana assets",
  meme: "memecoins and long-tail tokens",
  stock: "tokenized stocks",
  etf: "tokenized ETFs",
  commodity: "tokenized commodities",
  pre_ipo: "pre-IPO tokens",
};

type AssetsPage = { rows: AssetRow[]; total: number; loading: boolean };

/** Fallback while the full list loads: the cards already in this deck. */
function sortFor(view: ListView, cards: FeedCard[]) {
  const list = [...cards];
  if (view === "gainers") return list.sort((a, b) => (b.change24hPct ?? -1e9) - (a.change24hPct ?? -1e9));
  if (view === "new") return list.sort((a, b) => (a.ageHours ?? 1e9) - (b.ageHours ?? 1e9));
  return list.sort((a, b) => b.safety.score - a.safety.score);
}

const since = (iso: string | null | undefined) => arrivalText(iso);

/**
 * Desktop side panel: the top card's full breakdown, or the whole category ranked (top 50 of every
 * Solana asset in this tab, from the screener), with a link to the full list in Analyst.
 */
export function RightRail({
  top,
  cards,
  assetClass,
}: {
  top: FeedCard | null;
  cards: FeedCard[];
  assetClass: AssetTab;
}) {
  const [view, setView] = useState<View>("token");
  const { showRisky } = useSettings();
  const listView = view === "token" ? null : view;
  const qs = listView
    ? new URLSearchParams({
        class: assetClass,
        sort: SORT[listView],
        dir: "desc",
        limit: String(LIST_SIZE),
        solanaOnly: "true",
        showRisky: String(showRisky),
        // The deck's High-risk only switch applies to these lists too.
        ...(showRisky && { level: "red" }),
      }).toString()
    : "";
  const list = useQuery({
    queryKey: ["rail", qs],
    queryFn: () => fetchJson<AssetsPage>(`/api/assets?${qs}`),
    enabled: listView !== null,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
  const rows = list.data && !list.isPlaceholderData ? list.data.rows : null;
  const noun = NOUN[assetClass];
  const analystHref = listView
    ? `/analyst?${new URLSearchParams({ ...(assetClass !== "all" ? { class: assetClass } : {}), sort: SORT[listView] })}`
    : "/analyst";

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
        {listView === null ? (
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
            <p className="text-muted-foreground mb-2 flex items-baseline justify-between gap-2 px-2 text-xs">
              <span aria-live="polite">
                {rows
                  ? `Top ${Math.min(rows.length, LIST_SIZE)} of ${list.data!.total.toLocaleString("en-US")} ${noun}`
                  : list.isError
                    ? "From the tokens in this feed"
                    : "Ranking every token in this tab…"}
              </span>
              <Link
                href={analystHref}
                className="text-foreground inline-flex shrink-0 items-center gap-1 font-semibold hover:underline"
              >
                See all <ArrowRight className="size-3" aria-hidden />
              </Link>
            </p>
            {rows
              ? rows.map((r) => (
                  <TokenRow
                    key={r.id}
                    mint={r.solanaMint ?? r.id}
                    poolAddress={r.poolAddress}
                    symbol={r.symbol}
                    name={r.name}
                    imageUrl={r.imageUrl}
                    priceUsd={r.priceUsd}
                    change24hPct={r.change24hPct}
                    href={assetHref(r)}
                    level={r.score?.level}
                    figureUsd={listView === "new" ? r.solanaLiquidityUsd : (r.marketCapUsd ?? r.fdvUsd)}
                    figureText={listView === "new" ? since(r.solanaSince) : null}
                    figureLabel={listView === "new" ? "On Solana since" : "Market cap"}
                  />
                ))
              : sortFor(listView, cards)
                  .slice(0, 12)
                  .map((c) => (
                    <TokenRow
                      key={c.mint}
                      {...c}
                      href={c.rwa ? `/asset/${c.rwa.assetId}` : undefined}
                      level={c.safety.level}
                      figureUsd={listView === "new" ? c.liquidityUsd : (c.marketCapUsd ?? c.fdvUsd)}
                      figureText={listView === "new" ? since(c.poolCreatedAt) : null}
                      figureLabel={listView === "new" ? "On Solana since" : "Market cap"}
                    />
                  ))}
            <ApiTag section="analyst.screener" className="mt-3" />
          </>
        )}
      </div>
      <div className="flex justify-end px-4 pb-2">
        <CoinGeckoAttribution />
      </div>
      <p className="text-muted-foreground border-t border-white/[0.06] px-4 py-3 text-xs">
        Keys: <kbd>←</kbd> skip · <kbd>→</kbd> {top?.rwa ? "buy" : "snipe"} · <kbd>↑</kbd> details ·{" "}
        <kbd>S</kbd> save · <kbd>/</kbd> search
      </p>
    </aside>
  );
}
