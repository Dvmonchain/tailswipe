"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { mergeQueue } from "@/lib/feed/queue";
import type { AssetTab } from "@/lib/assets/types";
import type { FeedCard, FeedMode, FeedResponse } from "@/lib/feed/types";
import { ApiError, fetchJson } from "./api";
import { useSettings } from "./settings";

const SEEN_KEY = "tailswipe:seen:v1";
/** Fetch more when fewer than this many cards are left. */
const LOW_WATER = 5;
export const AUTO_REFRESH_MS = 60_000;
const NO_SEEN: ReadonlySet<string> = new Set();

function loadSeen(): Set<string> {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(SEEN_KEY) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

export type SwipeAction = "skip" | "buy";

/**
 * The swipe deck for one feed mode: a stable queue merged from the paginated
 * feed, minus tokens already swiped this session. Auto-refreshes every 60s
 * unless paused. Callers must remount (React `key`) when mode or showRisky
 * changes so the queue starts fresh.
 */
export function useDeck(
  assetClass: AssetTab,
  mode: FeedMode,
  paused: boolean,
  initialFeed: FeedResponse | null = null,
) {
  const { showRisky, showViewOnly } = useSettings();
  // "Show view-only assets" applies to the tokenized-asset class tabs only.
  const viewOnly = showViewOnly && assetClass !== "all" && assetClass !== "meme";
  const [seen, setSeen] = useState<Set<string>>(() =>
    typeof window === "undefined" ? new Set() : loadSeen(),
  );
  // Server-rendered cards show immediately; `seen` is applied by the merge effect
  // after hydration (sessionStorage isn't available on the server).
  const [queue, setQueue] = useState<FeedCard[]>(() =>
    initialFeed ? mergeQueue([], initialFeed.cards, NO_SEEN, showRisky) : [],
  );

  const query = useInfiniteQuery({
    queryKey: ["feed", assetClass, mode, showRisky, viewOnly],
    queryFn: ({ pageParam }) =>
      fetchJson<FeedResponse>(
        `/api/feed?assetClass=${assetClass}&mode=${mode}&cursor=${pageParam}&showRisky=${showRisky}&riskyOnly=${showRisky}${viewOnly ? "&viewOnly=true" : ""}`,
      ),
    initialPageParam: "1",
    ...(initialFeed && {
      initialData: { pages: [initialFeed], pageParams: ["1"] },
      initialDataUpdatedAt: Date.parse(initialFeed.generatedAt),
    }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    // While the server is still building the tokenized-asset list, check back every 5s.
    refetchInterval: (q) =>
      q.state.data?.pages[0]?.loading && !q.state.data.pages.some((p) => p.cards.length > 0)
        ? 5_000
        : paused
          ? false
          : AUTO_REFRESH_MS,
    retry: (count, err) => (err instanceof ApiError && err.isRateLimited ? count < 6 : count < 2),
    retryDelay: (count, err) =>
      err instanceof ApiError && err.retryAfterSeconds
        ? err.retryAfterSeconds * 1000
        : Math.min(1000 * 2 ** count, 10_000),
  });

  const incoming = useMemo(() => query.data?.pages.flatMap((p) => p.cards) ?? [], [query.data]);
  const hiddenRisky = query.data?.pages.reduce((a, p) => a + p.hiddenRisky, 0) ?? 0;
  const serverLoading = query.data?.pages[0]?.loading === true;
  const buyableTotal = query.data?.pages[0]?.buyableTotal;
  const viewOnlyTotal = query.data?.pages[0]?.viewOnlyTotal;

  // Merge new data into the stable queue whenever the feed changes.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing an external data source into local order-preserving state
    setQueue((prev) => mergeQueue(prev, incoming, seen, showRisky));
    // `seen` is intentionally not a dependency: acting on a card removes it directly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incoming, showRisky]);

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  useEffect(() => {
    if (queue.length < LOW_WATER && hasNextPage && !isFetchingNextPage && query.isSuccess) {
      void fetchNextPage();
    }
  }, [queue.length, hasNextPage, isFetchingNextPage, fetchNextPage, query.isSuccess]);

  /** Removes the top card after a swipe and remembers it for this session. */
  const act = useCallback((card: FeedCard) => {
    setQueue((q) => q.filter((c) => c.mint !== card.mint));
    setSeen((s) => {
      const next = new Set(s).add(card.mint);
      try {
        sessionStorage.setItem(SEEN_KEY, JSON.stringify([...next].slice(-500)));
      } catch {
        // ignore storage failures
      }
      return next;
    });
  }, []);

  /** Brings back skipped cards (used by the empty state). */
  const resetSeen = useCallback(() => {
    setSeen(new Set());
    sessionStorage.removeItem(SEEN_KEY);
    setQueue(mergeQueue([], incoming, new Set(), showRisky));
  }, [incoming, showRisky]);

  return {
    queue,
    hiddenRisky,
    /** RWA class tabs: Solana assets buyable now / view-only (restricted or no market). */
    buyableTotal,
    viewOnlyTotal,
    isLoading: query.isPending,
    isError: query.isError && queue.length === 0,
    error: query.error,
    /** Upstream is rate-limiting us and we're retrying with nothing to show. */
    coolingDown:
      queue.length === 0 &&
      !query.isError &&
      query.failureReason instanceof ApiError &&
      query.failureReason.isRateLimited,
    refetch: query.refetch,
    isFetching: query.isFetching,
    exhausted: query.isSuccess && !hasNextPage && queue.length === 0 && !serverLoading,
    /** Tokenized assets are still loading on the server ("Loading tokenized stocks…"). */
    serverLoading,
    /** This feed needs a paid CoinGecko plan. */
    act,
    resetSeen,
  };
}
