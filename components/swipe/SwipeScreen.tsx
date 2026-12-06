"use client";

import { Pause, Play, Shield, ShieldOff } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiTag, ApiToggle } from "@/components/api/ApiTag";
import { BuySheet } from "@/components/buy/BuySheet";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { CurrencySelect } from "@/components/CurrencySelect";
import { Logo } from "@/components/Logo";
import { Onboarding } from "@/components/onboarding/Onboarding";
import { SettingsSheet } from "@/components/settings/SettingsSheet";
import { TokenDetails } from "@/components/token/TokenDetails";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { WalletButton } from "@/components/wallet/WalletButton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMoney } from "@/lib/client/rates";
import { updateSettings, useSettings } from "@/lib/client/settings";
import { useAiSummaries } from "@/lib/client/aiSummaries";
import { useDeck } from "@/lib/client/useDeck";
import { useQuickBuy } from "@/lib/client/useQuickBuy";
import { FEED_MODES, type FeedCard, type FeedMode } from "@/lib/feed/types";
import { cn } from "@/lib/utils";
import { ActionBar } from "./ActionBar";
import { CardSkeleton } from "./CardSkeleton";
import { CardStack } from "./CardStack";
import { CoolingDown, FeedEmpty, FeedError } from "./FeedStates";
import type { SwipeCardHandle } from "./SwipeCard";

const TAB_LABEL: Record<FeedMode, string> = { trending: "Trending", fresh: "Fresh", safer: "Safer picks" };

function isTypingTarget(t: EventTarget | null) {
  return t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
}

export function SwipeScreen() {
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

      <div className="flex items-center justify-between gap-2 px-4 pb-2">
        <Tabs value={mode} onValueChange={(v) => setMode(v as FeedMode)}>
          <TabsList aria-label="Feed">
            {FEED_MODES.map((m) => (
              <TabsTrigger key={m} value={m}>
                {TAB_LABEL[m]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-pressed={paused}
            aria-label={paused ? "Resume auto-refresh (space)" : "Pause auto-refresh (space)"}
            className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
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
            {showRisky ? <ShieldOff className="size-3.5" aria-hidden /> : <Shield className="size-3.5" aria-hidden />}
            <span className="max-[400px]:sr-only">{showRisky ? "Risky shown" : "Risky hidden"}</span>
          </button>
        </div>
      </div>

      <ApiTag section={`feed.${mode}`} className="mx-4 mb-2" />

      {/* Remount per feed so the queue starts fresh (see useDeck). */}
      <Deck key={`${mode}:${showRisky}`} mode={mode} paused={paused} setPaused={setPaused} onSwitchMode={setMode} />

      <Onboarding />
      <footer className="flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 px-4 pb-2 text-center text-[11px] text-muted-foreground sm:justify-between">
        <span>Not financial advice. Long-tail tokens are high risk.</span>
        <CoinGeckoAttribution />
      </footer>
    </div>
  );
}

function Deck({
  mode,
  paused,
  setPaused,
  onSwitchMode,
}: {
  mode: FeedMode;
  paused: boolean;
  setPaused: (fn: (p: boolean) => boolean) => void;
  onSwitchMode: (m: FeedMode) => void;
}) {
  const deck = useDeck(mode, paused);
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
  const openBuy = useQuickBuy(openSheet, deck.act);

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
        onSkip={deck.act}
        onBuy={openBuy}
        onDetails={() => setDetailsOpen(true)}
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
          <p className="text-center text-xs text-muted-foreground" role="status">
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
        className="hidden w-[360px] shrink-0 self-center overflow-y-auto rounded-3xl border border-border bg-card p-5 md:block md:max-h-[calc(100%-1rem)]"
        aria-label="Token details"
      >
        {top ? <TokenDetails card={top} /> : <p className="text-sm text-muted-foreground">Details appear here.</p>}
        <ApiTag section="card.safety" className="mt-4" />
        <p className="mt-6 text-xs text-muted-foreground">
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

      <BuySheet key={buyKey} card={buyCard} open={buyOpen} onOpenChange={setBuyOpen} />
    </main>
  );
}
