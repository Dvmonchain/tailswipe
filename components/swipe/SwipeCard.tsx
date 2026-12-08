"use client";

import { animate, m, useMotionValue, useReducedMotion, useTransform, type PanInfo } from "framer-motion";
import { useImperativeHandle, type Ref } from "react";
import { haptic } from "@/lib/client/haptics";
import type { FeedCard } from "@/lib/feed/types";
import { CardFace } from "./CardFace";

/** Drag distance (px) or fling velocity (px/s) that commits a swipe. */
const DISTANCE = 110;
const VELOCITY = 650;
const SPRING = { type: "spring", stiffness: 420, damping: 32 } as const;

export interface SwipeCardHandle {
  skip: () => Promise<void>;
  buy: () => void;
  details: () => void;
}

/**
 * The top, draggable card. Left = skip (flies away), right = open the buy
 * sheet (springs back: buying always needs an explicit confirm), up = details.
 */
export function SwipeCard({
  card,
  onSkip,
  onBuy,
  onDetails,
  ref,
}: {
  card: FeedCard;
  onSkip: () => void;
  onBuy: () => void;
  onDetails: () => void;
  ref?: Ref<SwipeCardHandle>;
}) {
  const reduced = useReducedMotion() ?? false;
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-320, 0, 320], reduced ? [0, 0, 0] : [-14, 0, 14]);
  const skipOpacity = useTransform(x, [-DISTANCE, -24], [1, 0]);
  const buyOpacity = useTransform(x, [24, DISTANCE], [0, 1]);
  const upOpacity = useTransform(y, [-DISTANCE, -24], [1, 0]);

  const snapBack = () => {
    animate(x, 0, reduced ? { duration: 0 } : SPRING);
    animate(y, 0, reduced ? { duration: 0 } : SPRING);
  };

  const flyLeft = async () => {
    haptic(10);
    const w = typeof window === "undefined" ? 600 : window.innerWidth;
    await animate(x, -w * 1.3, reduced ? { duration: 0 } : { duration: 0.28, ease: "easeIn" });
    onSkip();
  };

  const nudge = async (dx: number) => {
    if (reduced) return;
    await animate(x, dx, { duration: 0.12 });
    snapBack();
  };

  useImperativeHandle(ref, () => ({
    skip: flyLeft,
    buy: () => {
      haptic([8, 40, 8]);
      void nudge(60);
      onBuy();
    },
    details: () => {
      haptic(6);
      onDetails();
    },
  }));

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const { offset, velocity } = info;
    if (offset.x < -DISTANCE || velocity.x < -VELOCITY) {
      void flyLeft();
    } else if (offset.x > DISTANCE || velocity.x > VELOCITY) {
      haptic([8, 40, 8]);
      snapBack();
      onBuy();
    } else if (offset.y < -DISTANCE || velocity.y < -VELOCITY) {
      haptic(6);
      snapBack();
      onDetails();
    } else {
      snapBack();
    }
  };

  return (
    <m.article
      aria-label={`${card.name}, ${card.symbol}. Swipe left to skip, right to buy, up for details.`}
      className="absolute inset-0 cursor-grab touch-none overflow-hidden rounded-[28px] bg-card shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)] ring-1 ring-white/[0.08] select-none active:cursor-grabbing"
      style={{ x, y, rotate }}
      drag
      dragMomentum={false}
      dragElastic={0.9}
      onDragEnd={onDragEnd}
    >
      <CardFace card={card} isTop />

      {/* Drag stamps */}
      <m.div
        aria-hidden
        style={{ opacity: skipOpacity }}
        className="pointer-events-none absolute top-24 right-5 rotate-12 rounded-xl border-[5px] border-danger bg-danger/10 px-4 py-1 text-4xl font-black tracking-widest text-danger backdrop-blur-sm"
      >
        NOPE
      </m.div>
      <m.div
        aria-hidden
        style={{ opacity: buyOpacity }}
        className="pointer-events-none absolute top-24 left-5 -rotate-12 rounded-xl border-[5px] border-honey bg-honey/10 px-4 py-1 text-4xl font-black tracking-widest text-honey backdrop-blur-sm"
      >
        {card.rwa ? "BUY" : "SNIPE"}
      </m.div>
      <m.div
        aria-hidden
        style={{ opacity: upOpacity }}
        className="pointer-events-none absolute inset-x-0 bottom-16 mx-auto w-fit rounded-xl border-[5px] border-sol-teal bg-sol-teal/10 px-4 py-1 text-3xl font-black tracking-widest text-sol-teal backdrop-blur-sm"
      >
        DETAILS
      </m.div>
    </m.article>
  );
}
