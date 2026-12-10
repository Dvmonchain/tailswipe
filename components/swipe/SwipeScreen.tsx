"use client";

import { Flame, Pause, Play, Shield, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiTag } from "@/components/api/ApiTag";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { Onboarding } from "@/components/onboarding/Onboarding";
import { EligibilityNotice } from "@/components/rwa/EligibilityNotice";
import { AppShell } from "@/components/shell/AppShell";
import { TokenDetails } from "@/components/token/TokenDetails";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMoney } from "@/lib/client/rates";
import { updateSettings, useSettings } from "@/lib/client/settings";
import { useAiSummaries } from "@/lib/client/aiSummaries";
import { useDeck } from "@/lib/client/useDeck";
import { useQuickBuy } from "@/lib/client/useQuickBuy";
import { track } from "@/lib/client/track";
import { recordSwipe, useSwipeStats } from "@/lib/client/swipeStats";
import { isWatched, toggleWatch, useWatchlist } from "@/lib/client/watchlist";
import { haptic } from "@/lib/client/haptics";
import { AssetClassSwitcher } from "@/components/assets/AssetClassSwitcher";
import { ModeToggle } from "@/components/shell/ModeToggle";
import { ASSET_TAB_LABEL, type AssetTab } from "@/lib/assets/types";
import {
  FEED_MODE_LABEL,
  FEED_MODES,
  RWA_FEED_MODES,
  type FeedCard,
  type FeedMode,
  type FeedResponse,
} from "@/lib/feed/types";
import { cn } from "@/lib/utils";
import { ActionBar } from "./ActionBar";
import { RightRail } from "./RightRail";
import { CardSkeleton } from "./CardSkeleton";
import { CardStack } from "./CardStack";
import { CoolingDown, FeedEmpty, FeedError, NoBuyableYet, RwaLoading } from "./FeedStates";
import { buyBlock } from "@/lib/rwa/buyUi";
import { DISCLAIMER } from "@/lib/disclaimer";
import type { SwipeCardHandle } from "./SwipeCard";

/** Loaded on the first Buy tap, so it stays off the first-paint path. */
const BuySheet = dynamic(() => import("@/components/buy/BuySheet").then((m) => m.BuySheet), { ssr: false });

const TAB_LABEL = FEED_MODE_LABEL;
const SHORT_TAB_LABEL: Partial<Record<FeedMode, string>> = { liquid: "Liquid", movers: "Movers" };

const modesFor = (t: AssetTab): readonly FeedMode[] =>
  t === "all" || t === "meme" ? FEED_MODES : RWA_FEED_MODES;

function isTypingTarget(t: EventTarget | null) {
  return t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
}

export function SwipeScreen({
  initialFeed = null,
  initialTab = "all",
}: {
  initialFeed?: FeedResponse | null;
  /** From /swipe?class=stock (the landing page links straight to a tab). */
  initialTab?: AssetTab;
}) {
  const [assetTab, setAssetTab] = useState<AssetTab>(initialTab);
  const [mode, setMode] = useState<FeedMode>(() => modesFor(initialTab)[0]);
  const [paused, setPaused] = useState(false);
  const { showRisky, showViewOnly } = useSettings();
  const modes = modesFor(assetTab);
  const rwaTab = assetTab !== "all" && assetTab !== "meme";
  const switchAssetTab = (t: AssetTab) => {
    // Every class switch starts on its default view: Trending for All and Memes, Most liquid for
    // Stocks, ETFs, Commodities and Pre-IPO. "Newest" exists in both lists but is never carried
    // over: the person picks Newest or Top movers themselves.
    if (t !== assetTab) setMode(modesFor(t)[0]);
    setAssetTab(t);
    track("asset_class_switch");
  };

  return (
    <AppShell fill tickerClass={assetTab}>
      <AssetClassSwitcher
        value={assetTab}
        onChange={switchAssetTab}
        leading={<ModeToggle compact className="md:hidden" />}
        className="-mb-1 px-3 pt-3 sm:px-4"
      />
      {/* Each feed tab controls a real tab panel (ARIA); only the active one renders the deck. */}
      <Tabs
        value={mode}
        onValueChange={(v) => setMode(v as FeedMode)}
        className="flex min-h-0 flex-1 flex-col gap-0"
      >
        {/* Wraps on narrow phones: the Safer / High-risk switch moves under the feed tabs. */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-3 pb-2 sm:px-4">
          <TabsList aria-label="Feed" className="bg-surface h-10 rounded-2xl p-1 ring-1 ring-white/[0.06]">
            {modes.map((m) => (
              <TabsTrigger
                key={m}
                value={m}
                className="data-active:bg-honey data-active:text-honey-foreground dark:data-active:bg-honey dark:data-active:text-honey-foreground rounded-xl px-3 text-[13px] font-semibold max-sm:px-2 dark:data-active:border-transparent"
              >
                {SHORT_TAB_LABEL[m] ? (
                  <>
                    {/* Phones: short label so the row (and the risk switch) stays on one line. */}
                    <span className="sm:hidden" aria-hidden>
                      {SHORT_TAB_LABEL[m]}
                    </span>
                    <span className="max-sm:sr-only">{TAB_LABEL[m]}</span>
                  </>
                ) : (
                  TAB_LABEL[m]
                )}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="ml-auto flex items-center gap-1">
            <StreakPill />
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-pressed={paused}
              aria-label={paused ? "Resume auto-refresh (space)" : "Pause auto-refresh (space)"}
              className="text-muted-foreground hover:bg-muted hover:text-foreground grid size-8 place-items-center rounded-full"
            >
              {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
            </button>
            {/* Two lists, never a mix: the active side is filled, so it always says what you see. */}
            <div
              role="radiogroup"
              aria-label="Which tokens to show"
              className="bg-surface flex h-9 items-center gap-0.5 rounded-full p-0.5 ring-1 ring-white/10"
            >
              <button
                type="button"
                role="radio"
                aria-checked={!showRisky}
                onClick={() => updateSettings({ showRisky: false })}
                className={cn(
                  "flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-colors max-sm:px-2",
                  !showRisky
                    ? "bg-safe text-safe-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Shield className="size-3.5" aria-hidden />
                {/* Phones: icon only (the row must stay one line so the card keeps its height). */}
                <span className="max-sm:sr-only">Safer + caution</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={showRisky}
                onClick={() => updateSettings({ showRisky: true })}
                className={cn(
                  "flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-colors max-sm:px-2",
                  showRisky ? "bg-danger text-white shadow-sm" : "text-muted-foreground hover:text-danger",
                )}
              >
                <ShieldOff className="size-3.5" aria-hidden />
                <span className="max-sm:sr-only">High-risk only</span>
              </button>
            </div>
          </div>
        </div>

        {showRisky && (
          <p
            role="status"
            className="bg-danger/10 text-danger ring-danger/30 mx-4 mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl px-3 py-2 text-xs font-medium ring-1 ring-inset"
          >
            <ShieldOff className="size-3.5 shrink-0" aria-hidden />
            <span>
              Showing high-risk tokens only (red score).
              <span className="max-sm:hidden"> Buying one always needs an extra confirmation.</span>
            </span>
            <button
              type="button"
              onClick={() => updateSettings({ showRisky: false })}
              className="text-foreground font-semibold underline underline-offset-2"
            >
              Back to safer + caution
            </button>
          </p>
        )}

        <div className="mx-4 mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <ApiTag section={assetTab === "all" || assetTab === "meme" ? `feed.${mode}` : "rwa.card"} />
          {rwaTab && (
            <label className="text-muted-foreground flex cursor-pointer items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={showViewOnly}
                onChange={(e) => updateSettings({ showViewOnly: e.target.checked })}
                className="size-3.5 accent-[var(--honey)]"
              />
              Show view-only assets
            </label>
          )}
        </div>

        {modes.map((m) => (
          <TabsContent
            key={m}
            value={m}
            forceMount
            hidden={m !== mode}
            className="flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"
          >
            {/* Fresh queue per feed (see useDeck). */}
            {m === mode && (
              <Deck
                key={`${assetTab}:${mode}:${showRisky}:${rwaTab && showViewOnly}`}
                assetClass={assetTab}
                mode={mode}
                // Server-rendered first page; only valid for the default feed (All · Trending).
                initialFeed={
                  assetTab === "all" && mode === initialFeed?.mode && !showRisky ? initialFeed : null
                }
                paused={paused}
                setPaused={setPaused}
                onSwitchMode={setMode}
              />
            )}
          </TabsContent>
        ))}
      </Tabs>

      <Onboarding />
      <footer className="text-muted-foreground flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-center text-[11px] text-balance sm:justify-between">
        <span className="sm:hidden">
          {DISCLAIMER} <CoinGeckoAttribution className="inline text-[11px]" />
        </span>
        <span className="hidden sm:inline">{DISCLAIMER}</span>
        <CoinGeckoAttribution className="hidden sm:inline-flex" />
      </footer>
    </AppShell>
  );
}

/** Your streak and risky tokens dodged (this browser only). */
function StreakPill() {
  const stats = useSwipeStats();
  if (stats.swiped === 0) return null;
  return (
    <span
      className="bg-honey/10 text-honey ring-honey/25 mr-1 flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-semibold ring-1 ring-inset"
      title={`${stats.swiped} tokens judged · ${stats.dodged} risky tokens dodged`}
    >
      <Flame className="size-3.5" aria-hidden />
      {stats.streakDays}
      <span className="sr-only">-day streak, {stats.dodged} risky tokens dodged</span>
      <span className="max-[520px]:hidden" aria-hidden>
        · {stats.dodged} dodged
      </span>
    </span>
  );
}

function Deck({
  assetClass,
  mode,
  initialFeed,
  paused,
  setPaused,
  onSwitchMode,
}: {
  assetClass: AssetTab;
  mode: FeedMode;
  initialFeed: FeedResponse | null;
  paused: boolean;
  setPaused: (fn: (p: boolean) => boolean) => void;
  onSwitchMode: (m: FeedMode) => void;
}) {
  const deck = useDeck(assetClass, mode, paused, initialFeed);
  const queue = useAiSummaries(deck.queue);
  const { showRisky, showViewOnly, defaultBuyUsd } = useSettings();
  const money = useMoney();
  const rwaTab = assetClass !== "all" && assetClass !== "meme";
  const topRef = useRef<SwipeCardHandle>(null);
  const [buyCard, setBuyCard] = useState<FeedCard | null>(null);
  const [buyOpen, setBuyOpen] = useState(false);
  const [buyKey, setBuyKey] = useState(0);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const top = queue[0] ?? null;

  const openSheet = useCallback((card: FeedCard) => {
    setBuyCard(card);
    setBuyKey((k) => k + 1);
    setBuyOpen(true);
  }, []);
  const onSkip = useCallback(
    (card: FeedCard) => {
      track("swipe_skip");
      recordSwipe("skip", { level: card.safety.level, flagged: card.safety.flags.length > 0 });
      deck.act(card);
    },
    [deck.act], // eslint-disable-line react-hooks/exhaustive-deps -- act is stable
  );
  const quickBuy = useQuickBuy(openSheet, deck.act);
  const openBuy = useCallback(
    (card: FeedCard) => {
      // Not buyable on Solana right now (issuer restricted / no market): swiping right saves it.
      if (card.rwa && buyBlock(card.rwa)) {
        track("swipe_save_viewonly");
        if (!isWatched(card.mint)) toggleWatch(card);
        toast("Saved — not buyable on Solana right now");
        deck.act(card);
        return;
      }
      track("swipe_buy");
      quickBuy(card);
    },
    [quickBuy, deck.act], // eslint-disable-line react-hooks/exhaustive-deps -- act is stable
  );
  const blocked = top?.rwa ? buyBlock(top.rwa) : null;

  const watch = useWatchlist();
  const saved = top ? watch.some((w) => w.mint === top.mint) : false;
  const onSave = useCallback(() => {
    if (!top) return;
    haptic(6);
    const now = toggleWatch(top);
    toast(now ? `Saved $${top.symbol} to your watchlist` : `Removed $${top.symbol} from your watchlist`);
  }, [top]);

  // Keyboard: ← skip, → buy, ↑ details, S save, Space pause auto-refresh.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || buyOpen || detailsOpen || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
        return;
      }
      if (!top) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        void topRef.current?.skip();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        topRef.current?.buy();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        topRef.current?.details();
      } else if (e.key === "s" || e.key === "S") {
        e.preventDefault();
        onSave();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [top, buyOpen, detailsOpen, setPaused, onSave]);

  let stage: React.ReactNode;
  if (deck.coolingDown) stage = <CoolingDown />;
  else if (deck.serverLoading && !top) stage = <RwaLoading assetClass={assetClass} />;
  else if (deck.isLoading && !top) stage = <CardSkeleton />;
  else if (deck.isError) stage = <FeedError error={deck.error} onRetry={() => void deck.refetch()} />;
  else if (!top && deck.exhausted && rwaTab && !showViewOnly && deck.buyableTotal === 0)
    stage = (
      <NoBuyableYet
        assetClass={assetClass}
        viewOnly={deck.viewOnlyTotal ?? 0}
        onShowViewOnly={() => updateSettings({ showViewOnly: true })}
      />
    );
  else if (!top && deck.exhausted)
    stage = (
      <FeedEmpty
        mode={mode}
        hiddenRisky={deck.hiddenRisky}
        showRisky={showRisky}
        onShowRisky={() => updateSettings({ showRisky: true })}
        onHideRisky={() => updateSettings({ showRisky: false })}
        onSwitchMode={onSwitchMode}
        onStartOver={deck.resetSeen}
      />
    );
  else if (!top) stage = <CardSkeleton />;
  else
    stage = (
      <CardStack
        cards={queue}
        topRef={topRef}
        onSkip={onSkip}
        onBuy={openBuy}
        onDetails={() => {
          track("details_open");
          setDetailsOpen(true);
        }}
      />
    );

  return (
    <main className="flex min-h-0 flex-1 justify-center gap-6 px-3 pb-2 md:px-6">
      <section
        className="flex min-h-0 w-full max-w-[430px] flex-col justify-center gap-3"
        aria-label={`${ASSET_TAB_LABEL[assetClass]}: ${TAB_LABEL[mode]} tokens`}
      >
        {top?.rwa && <EligibilityNotice compact />}
        <div className="relative min-h-0 w-full flex-1 md:max-h-[740px]">{stage}</div>
        {paused && (
          <p className="text-muted-foreground text-center text-xs" role="status">
            Auto-refresh paused · press Space or ▶ to resume
          </p>
        )}
        <ActionBar
          disabled={!top}
          buyLabel={money(defaultBuyUsd, { whole: true })}
          verb={top?.rwa ? "Buy" : "Snipe"}
          saved={saved}
          onSkip={() => void topRef.current?.skip()}
          onSave={onSave}
          onDetails={() => topRef.current?.details()}
          onBuy={() => topRef.current?.buy()}
          blocked={blocked?.label ?? null}
        />
        {blocked && (
          <p className="text-muted-foreground -mt-1 text-center text-xs text-balance" role="note">
            {blocked.reason} Swipe right to save it to your watchlist.
            {blocked.accessUrl && (
              <>
                {" "}
                <a
                  href={blocked.accessUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-foreground underline underline-offset-2"
                >
                  How to get access
                </a>
              </>
            )}
          </p>
        )}
      </section>

      {/* Desktop (1024px+): the top card's breakdown, or what's moving in this feed. Narrower
          screens get the same breakdown in the swipe-up Details sheet, so the card is never squeezed. */}
      <div className="hidden min-h-0 lg:flex lg:max-h-[820px]">
        <RightRail top={top} cards={queue} assetClass={assetClass} />
      </div>

      <Sheet open={detailsOpen} onOpenChange={setDetailsOpen}>
        <SheetContent side="bottom" className="mx-auto max-h-[85dvh] max-w-lg overflow-y-auto rounded-t-3xl">
          <SheetHeader>
            <SheetTitle>Token details</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-6">{top && <TokenDetails card={top} />}</div>
        </SheetContent>
      </Sheet>

      {buyCard && <BuySheet key={buyKey} card={buyCard} open={buyOpen} onOpenChange={setBuyOpen} />}
    </main>
  );
}
