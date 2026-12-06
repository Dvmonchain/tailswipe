"use client";

import { Pause, Play, Shield, ShieldOff } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiTag, ApiToggle } from "@/components/api/ApiTag";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { CurrencySelect } from "@/components/CurrencySelect";
import { Logo } from "@/components/Logo";
import { Onboarding } from "@/components/onboarding/Onboarding";
import { SettingsSheet } from "@/components/settings/SettingsSheet";
import { TokenDetails } from "@/components/token/TokenDetails";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { WalletButton } from "@/components/wallet/WalletButton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMoney } from "@/lib/client/rates";
import { updateSettings, useSettings } from "@/lib/client/settings";
import { useAiSummaries } from "@/lib/client/aiSummaries";
import { useDeck } from "@/lib/client/useDeck";
import { useQuickBuy } from "@/lib/client/useQuickBuy";
import { track } from "@/lib/client/track";
import { FEED_MODES, type FeedCard, type FeedMode, type FeedResponse } from "@/lib/feed/types";
import { cn } from "@/lib/utils";
import { ActionBar } from "./ActionBar";
import { CardSkeleton } from "./CardSkeleton";
import { CardStack } from "./CardStack";
import { CoolingDown, FeedEmpty, FeedError } from "./FeedStates";
import type { SwipeCardHandle } from "./SwipeCard";

/** Loaded on the first Buy tap, so it stays off the first-paint path. */
const BuySheet = dynamic(() => import("@/components/buy/BuySheet").then((m) => m.BuySheet), { ssr: false });

const TAB_LABEL: Record<FeedMode, string> = { trending: "Trending", fresh: "Fresh", safer: "Safer picks" };

function isTypingTarget(t: EventTarget | null) {
  return t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
}

export function SwipeScreen({ initialFeed = null }: { initialFeed?: FeedResponse | null }) {
  const [mode, setMode] = useState<FeedMode>("trending");
  const [paused, setPaused] = useState(false);
  const { showRisky } = useSettings();

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="flex items-center justify-between gap-2 px-4 pt-3 pb-2">
        <Logo compact />
        <div className="flex items-center gap-2">
          <ApiToggle className="max-sm:hidden" />
          <CurrencySelect className="w-[84px]" />
          <SettingsSheet />
          <WalletButton />
        </div>
      </header>

      {/* Each feed tab controls a real tab panel (ARIA); only the active one renders the deck. */}
      <Tabs
        value={mode}
        onValueChange={(v) => setMode(v as FeedMode)}
        className="flex min-h-0 flex-1 flex-col gap-0"
      >
        <div className="flex items-center justify-between gap-2 px-4 pb-2">
          <TabsList aria-label="Feed">
            {FEED_MODES.map((m) => (
              <TabsTrigger key={m} value={m}>
                {TAB_LABEL[m]}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-pressed={paused}
              aria-label={paused ? "Resume auto-refresh (space)" : "Pause auto-refresh (space)"}
              className="text-muted-foreground hover:bg-muted hover:text-foreground grid size-8 place-items-center rounded-full"
            >
              {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ showRisky: !showRisky })}
              aria-pressed={showRisky}
              className={cn(
                "flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
                showRisky ? "bg-danger/10 text-danger ring-danger/30" : "bg-safe/10 text-safe ring-safe/30",
              )}
            >
              {showRisky ? (
                <ShieldOff className="size-3.5" aria-hidden />
              ) : (
                <Shield className="size-3.5" aria-hidden />
              )}
              <span className="max-[400px]:sr-only">{showRisky ? "Risky shown" : "Risky hidden"}</span>
            </button>
          </div>
        </div>

        <ApiTag section={`feed.${mode}`} className="mx-4 mb-2" />

        {FEED_MODES.map((m) => (
          <TabsContent
            key={m}
            value={m}
            forceMount
            hidden={m !== mode}
            className="flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"
          >
            {/* Remount per feed so the queue starts fresh (see useDeck). */}
            {m === mode && (
              <Deck
                key={`${mode}:${showRisky}`}
                mode={mode}
                // Server-rendered first page; only valid for the default feed.
                initialFeed={mode === initialFeed?.mode && !showRisky ? initialFeed : null}
                paused={paused}
                setPaused={setPaused}
                onSwitchMode={setMode}
              />
            )}
          </TabsContent>
        ))}
      </Tabs>

      <Onboarding />
      <footer className="text-muted-foreground flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 px-4 pb-2 text-center text-[11px] sm:justify-between">
        <span>Not financial advice. Long-tail tokens are high risk.</span>
        <CoinGeckoAttribution />
      </footer>
    </div>
  );
}

function Deck({
  mode,
  initialFeed,
  paused,
  setPaused,
  onSwitchMode,
}: {
  mode: FeedMode;
  initialFeed: FeedResponse | null;
  paused: boolean;
  setPaused: (fn: (p: boolean) => boolean) => void;
  onSwitchMode: (m: FeedMode) => void;
}) {
  const deck = useDeck(mode, paused, initialFeed);
  const queue = useAiSummaries(deck.queue);
  const { showRisky, defaultBuyUsd } = useSettings();
  const money = useMoney();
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
      deck.act(card);
    },
    [deck.act], // eslint-disable-line react-hooks/exhaustive-deps -- act is stable
  );
  const quickBuy = useQuickBuy(openSheet, deck.act);
  const openBuy = useCallback(
    (card: FeedCard) => {
      track("swipe_buy");
      quickBuy(card);
    },
    [quickBuy],
  );

  // Keyboard: ← skip, → buy, ↑ details, Space pause auto-refresh.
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
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [top, buyOpen, detailsOpen, setPaused]);

  let stage: React.ReactNode;
  if (deck.coolingDown) stage = <CoolingDown />;
  else if (deck.isLoading && !top) stage = <CardSkeleton />;
  else if (deck.isError) stage = <FeedError error={deck.error} onRetry={() => void deck.refetch()} />;
  else if (!top && deck.exhausted)
    stage = (
      <FeedEmpty
        mode={mode}
        hiddenRisky={deck.hiddenRisky}
        showRisky={showRisky}
        onShowRisky={() => updateSettings({ showRisky: true })}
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
        className="flex min-h-0 w-full max-w-[420px] flex-col justify-center gap-3"
        aria-label={`${TAB_LABEL[mode]} tokens`}
      >
        <div className="relative min-h-0 w-full flex-1 md:max-h-[720px]">{stage}</div>
        {paused && (
          <p className="text-muted-foreground text-center text-xs" role="status">
            Auto-refresh paused · press Space or ▶ to resume
          </p>
        )}
        <ActionBar
          disabled={!top}
          buyLabel={money(defaultBuyUsd, { whole: true })}
          onSkip={() => void topRef.current?.skip()}
          onDetails={() => topRef.current?.details()}
          onBuy={() => topRef.current?.buy()}
        />
      </section>

      {/* Desktop/tablet: details side panel for the top card */}
      <aside
        className="border-border bg-card hidden w-[360px] shrink-0 self-center overflow-y-auto rounded-3xl border p-5 md:block md:max-h-[calc(100%-1rem)]"
        aria-label="Token details"
      >
        {top ? (
          <TokenDetails card={top} />
        ) : (
          <p className="text-muted-foreground text-sm">Details appear here.</p>
        )}
        <ApiTag section="card.safety" className="mt-4" />
        <p className="text-muted-foreground mt-6 text-xs">
          Keyboard: <kbd>←</kbd> skip · <kbd>→</kbd> buy · <kbd>↑</kbd> details · <kbd>Space</kbd> pause
        </p>
      </aside>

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
