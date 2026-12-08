"use client";

import { m, useReducedMotion } from "framer-motion";
import type { Ref } from "react";
import type { FeedCard } from "@/lib/feed/types";
import { CardFace } from "./CardFace";
import { SwipeCard, type SwipeCardHandle } from "./SwipeCard";

/**
 * Top card plus two pre-rendered cards behind it. Behind-cards are static
 * (no sparkline fetch) and animate forward when the top card leaves.
 */
export function CardStack({
  cards,
  topRef,
  onSkip,
  onBuy,
  onDetails,
}: {
  cards: FeedCard[];
  topRef: Ref<SwipeCardHandle>;
  onSkip: (card: FeedCard) => void;
  onBuy: (card: FeedCard) => void;
  onDetails: (card: FeedCard) => void;
}) {
  const reduced = useReducedMotion() ?? false;
  const visible = cards.slice(0, 3);

  return (
    <div className="relative h-full w-full">
      {visible
        .map((card, i) => {
          if (i === 0) {
            return (
              <m.div
                key={card.mint}
                className="absolute inset-0 z-30"
                initial={reduced ? false : { scale: 0.96, y: 10 }}
                animate={{ scale: 1, y: 0 }}
                transition={{ duration: reduced ? 0 : 0.2 }}
              >
                <SwipeCard
                  ref={topRef}
                  card={card}
                  onSkip={() => onSkip(card)}
                  onBuy={() => onBuy(card)}
                  onDetails={() => onDetails(card)}
                />
              </m.div>
            );
          }
          return (
            <m.div
              key={card.mint}
              aria-hidden
              inert
              className="absolute inset-0 overflow-hidden rounded-[28px] bg-card ring-1 ring-white/[0.06]"
              style={{ zIndex: 30 - i * 10 }}
              initial={false}
              animate={{ scale: 1 - i * 0.04, y: i * 14 }}
              transition={{ duration: reduced ? 0 : 0.2 }}
            >
              <CardFace card={card} isTop={false} />
              {/* Dim with an opaque overlay (not opacity) so cards never show through each other, and go
                  fully solid at the bottom, where this card peeks out under the top one. */}
              <div className="absolute inset-0 bg-background" style={{ opacity: 0.35 + i * 0.15 }} />
              <div className="from-background absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-35% to-transparent" />
            </m.div>
          );
        })
        .reverse()}
    </div>
  );
}
