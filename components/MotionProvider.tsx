"use client";

import { LazyMotion } from "framer-motion";

const loadFeatures = () => import("@/lib/client/motionFeatures").then((m) => m.default);

/**
 * Lets `m.*` components render immediately while the animation/drag engine
 * loads in the background. `strict` makes a stray `motion.*` a dev error, since
 * it would pull the full engine back into the first-paint bundle.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      {children}
    </LazyMotion>
  );
}
