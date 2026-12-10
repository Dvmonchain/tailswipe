"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Shown when an address looks like a tokenized asset (Ondo-style) but the CoinGecko RWA index is
 * still loading: re-checks every 5 seconds instead of showing it as a memecoin by mistake.
 */
export function RwaPending() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 5_000);
    return () => clearInterval(t);
  }, [router]);
  return (
    <div className="mx-auto max-w-md px-4 pt-28 text-center" role="status">
      <div className="bg-muted mx-auto mb-4 size-10 animate-pulse rounded-full motion-reduce:animate-none" />
      <p className="font-semibold">Checking this tokenized asset…</p>
      <p className="text-muted-foreground mt-1 text-sm">
        Loading the CoinGecko tokenized-asset index. This page updates by itself.
      </p>
    </div>
  );
}
