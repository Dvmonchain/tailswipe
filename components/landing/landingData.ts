"use client";

import { useQuery } from "@tanstack/react-query";
import { animate, useInView, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import type { ScreenerResult } from "@/lib/assets/screener";
import { fetchJson } from "@/lib/client/api";
import type { FeedResponse } from "@/lib/feed/types";
import type { Heatmap } from "@/lib/market/heatmap";
import type { MarketOverview } from "@/lib/market/overview";
import type { AssetDetail } from "@/lib/rwa/asset";

/**
 * Live data for the landing page. Every figure on the page comes from the app's own API routes
 * (and so from the CoinGecko Pro API): nothing is hard-coded. While the tokenized-asset data is
 * still building on a cold server, the screener answers `loading: true` and we poll.
 */
type Screener = ScreenerResult & { nextCursor: number | null };

export function useOverview() {
  return useQuery({
    queryKey: ["market-overview"],
    queryFn: () => fetchJson<MarketOverview>("/api/market/overview"),
    staleTime: 60_000,
    refetchInterval: (q) => (q.state.data?.tokenizedAll ? 120_000 : 8_000),
  });
}

export function useScreener(qs: string) {
  return useQuery({
    queryKey: ["assets", qs],
    queryFn: () => fetchJson<Screener>(`/api/assets?${qs}`),
    staleTime: 60_000,
    refetchInterval: (q) => (q.state.data?.loading ? 5_000 : 120_000),
  });
}

export function useAssetDetail(id: string) {
  return useQuery({
    queryKey: ["asset", id],
    queryFn: () => fetchJson<AssetDetail>(`/api/asset/${id}`),
    staleTime: 120_000,
    retry: (n) => n < 8,
    retryDelay: 5_000,
  });
}

export function useHeatmapData(group: "tokenized" | "memes" | "sectors") {
  return useQuery({
    queryKey: ["heatmap", group],
    queryFn: () => fetchJson<Heatmap>(`/api/market/heatmap?group=${group}`),
    staleTime: 120_000,
  });
}

export function useFeed(qs: string) {
  return useQuery({
    queryKey: ["landing-feed", qs],
    queryFn: () => fetchJson<FeedResponse>(`/api/feed?${qs}`),
    staleTime: 60_000,
    refetchInterval: (q) => (q.state.data?.loading ? 5_000 : false),
  });
}

/** Counts up to `value` the first time the element scrolls into view (instantly with reduced motion). */
export function useCountUp(value: number | null | undefined, duration = 1.4) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-10% 0px" });
  const reduced = useReducedMotion() ?? false;
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    if (value == null || !inView || reduced) return;
    const c = animate(0, value, { duration, ease: [0.16, 1, 0.3, 1], onUpdate: setShown });
    return () => c.stop();
  }, [value, inView, reduced, duration]);
  // Reduced motion: show the number as is, no count.
  return [ref, reduced ? (value ?? null) : shown] as const;
}
