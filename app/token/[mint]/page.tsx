import type { Metadata } from "next";
import { Suspense } from "react";
import { TokenScreen, TokenScreenSkeleton } from "@/components/token/TokenScreen";

export const metadata: Metadata = {
  title: "Token · Tailswipe",
};

/** The token address is a runtime param, so the screen renders inside Suspense (cacheComponents). */
export default function TokenPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl px-4 pt-20">
          <TokenScreenSkeleton />
        </div>
      }
    >
      <TokenScreen />
    </Suspense>
  );
}
