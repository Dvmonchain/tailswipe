"use client";

import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { CardFace } from "@/components/swipe/CardFace";
import { CardSkeleton } from "@/components/swipe/CardSkeleton";
import { fetchJson } from "@/lib/client/api";
import type { FeedResponse } from "@/lib/feed/types";

/** Non-interactive live card on the landing page, cycling through Safer picks. */
export function LivePreview() {
  const reduced = useReducedMotion() ?? false;
  const { data, isError } = useQuery({
    queryKey: ["feed-preview"],
    queryFn: () => fetchJson<FeedResponse>("/api/feed?mode=safer"),
    staleTime: 60_000,
  });
  const cards = data?.cards.slice(0, 6) ?? [];
  const [i, setI] = useState(0);

  useEffect(() => {
    if (reduced || cards.length < 2) return;
    const id = setInterval(() => setI((n) => (n + 1) % cards.length), 4500);
    return () => clearInterval(id);
  }, [cards.length, reduced]);

  const card = cards[i % Math.max(cards.length, 1)];

  return (
    <div className="relative mx-auto h-[600px] w-full max-w-[380px]" aria-label="Live preview of a Tailswipe card">
      <div className="absolute inset-0 translate-x-3 translate-y-4 rotate-3 rounded-3xl bg-gradient-to-br from-sol-purple/40 to-sol-teal/40 blur-[1px]" aria-hidden />
      <div className="absolute inset-0 overflow-hidden rounded-3xl border border-border bg-card shadow-2xl shadow-black/40">
        {isError ? (
          <div className="grid h-full place-items-center p-6 text-center text-sm text-muted-foreground">
            Live preview unavailable right now.
          </div>
        ) : !card ? (
          <CardSkeleton />
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={card.mint}
              className="h-full"
              initial={reduced ? false : { opacity: 0, x: 40, rotate: 2 }}
              animate={{ opacity: 1, x: 0, rotate: 0 }}
              exit={reduced ? undefined : { opacity: 0, x: -60, rotate: -4 }}
              transition={{ duration: 0.3 }}
            >
              <CardFace card={card} isTop />
            </motion.div>
          </AnimatePresence>
        )}
      </div>
      <span className="absolute -top-3 left-4 rounded-full bg-safe px-2.5 py-0.5 text-[11px] font-semibold text-safe-foreground shadow">
        ● LIVE
      </span>
    </div>
  );
}
