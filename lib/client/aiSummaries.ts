"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo, useSyncExternalStore } from "react";
import type { FeedCard } from "@/lib/feed/types";
import type { SummaryResponse } from "@/lib/summary/types";
import { fetchJson } from "./api";

/** How many upcoming cards to upgrade ahead of the user. */
const LOOKAHEAD = 5;

// Shared summary map (pool → text) for this tab. External store, not query
// cache, so nothing reads the clock during render (cacheComponents rule).
let map: Record<string, string> = {};
let off = false;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => (listeners.add(fn), () => void listeners.delete(fn));
const EMPTY: Record<string, string> = {};
function merge(next: Record<string, string>, disabled: boolean) {
  if (disabled) off = true;
  if (Object.keys(next).length) map = { ...map, ...next };
  listeners.forEach((l) => l());
}

/**
 * Upgrades the next few cards' template summaries to AI summaries in one
 * batched request. Results accumulate in a shared map; if the server has no
 * Anthropic key we stop asking. Returns the cards with summaries applied.
 */
export function useAiSummaries(cards: FeedCard[]): FeedCard[] {
  const current = useSyncExternalStore(
    subscribe,
    () => map,
    () => EMPTY,
  );
  const disabled = useSyncExternalStore(
    subscribe,
    () => off,
    () => true,
  );

  const want = cards
    .slice(0, LOOKAHEAD)
    // Tokenized assets keep their template summary (no pool to summarise).
    .filter((c) => !c.rwa && c.poolAddress && c.summarySource === "template" && !current[c.poolAddress])
    .map((c) => c.poolAddress);

  useQuery({
    queryKey: ["ai-summary-batch", want.join(",")],
    enabled: !disabled && want.length > 0,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const r = await fetchJson<SummaryResponse>("/api/summary", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pools: want }),
      });
      merge(r.summaries, !r.enabled);
      return r;
    },
  });

  return useMemo(
    () =>
      cards.map((c) =>
        c.summarySource === "template" && current[c.poolAddress]
          ? { ...c, summary: current[c.poolAddress]!, summarySource: "ai" as const }
          : c,
      ),
    [cards, current],
  );
}
