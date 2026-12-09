"use client";

import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { CardFace } from "@/components/swipe/CardFace";
import { CardSkeleton } from "@/components/swipe/CardSkeleton";
import { fetchJson } from "@/lib/client/api";
import type { FeedResponse } from "@/lib/feed/types";

/**
 * Non-interactive live card on the landing page: Safer memecoin picks and the most liquid
 * tokenized stocks, taking turns, so the hero shows both halves of the app.
 */
export function LivePreview() {
  const reduced = useReducedMotion() ?? false;
  const { data, isError } = useQuery({
    queryKey: ["feed-preview"],
    queryFn: () => fetchJson<FeedResponse>("/api/feed?mode=safer"),
    staleTime: 60_000,
  });
  const stocks = useQuery({
    queryKey: ["feed-preview", "stock"],
    queryFn: () => fetchJson<FeedResponse>("/api/feed?assetClass=stock&mode=liquid"),
    staleTime: 60_000,
    refetchInterval: (q) => (q.state.data?.loading ? 5_000 : false),
  });
  const memes = data?.cards.slice(0, 4) ?? [];
  const rwa = stocks.data?.cards.slice(0, 4) ?? [];
  const cards = memes.flatMap((c, k) => (rwa[k] ? [c, rwa[k]] : [c]));
  const [i, setI] = useState(0);

  useEffect(() => {
    if (reduced || cards.length < 2) return;
    const id = setInterval(() => setI((n) => (n + 1) % cards.length), 4500);
    return () => clearInterval(id);
  }, [cards.length, reduced]);

  const card = cards[i % Math.max(cards.length, 1)];

  return (
    <div className="relative h-[620px] w-full" role="group" aria-label="Live preview of a Tailswipe card">
      <div className="bg-card absolute inset-0 overflow-hidden rounded-[36px] ring-1 ring-white/[0.06]">
        {isError ? (
          <div className="text-muted-foreground grid h-full place-items-center p-6 text-center text-sm">
            Live preview unavailable right now.
          </div>
        ) : !card ? (
          <CardSkeleton />
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={card.mint}
              className="h-full"
              initial={reduced ? false : { opacity: 0, x: 40, rotate: 2 }}
              animate={{ opacity: 1, x: 0, rotate: 0 }}
              exit={reduced ? undefined : { opacity: 0, x: -60, rotate: -4 }}
              transition={{ duration: 0.3 }}
            >
              <CardFace card={card} isTop />
            </m.div>
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
