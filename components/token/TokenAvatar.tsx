"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/** Token logo with a deterministic gradient + initials fallback. */
export function TokenAvatar({
  src,
  symbol,
  size = 44,
  className,
}: {
  src: string | null;
  symbol: string;
  size?: number;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const hue = [...symbol].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
  const initials =
    symbol
      .replace(/[^\p{L}\p{N}]/gu, "")
      .slice(0, 2)
      .toUpperCase() || "?";

  if (src && !failed) {
    return (
      // Plain <img>: logos come from many CoinGecko/GeckoTerminal hosts and are
      // tiny; Next image optimization would only add cost and latency here.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className={cn("bg-muted shrink-0 rounded-full object-cover", className)}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <div
      aria-hidden
      className={cn("grid shrink-0 place-items-center rounded-full font-semibold text-white", className)}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: `linear-gradient(135deg, hsl(${hue} 70% 45%), hsl(${(hue + 60) % 360} 70% 35%))`,
      }}
    >
      {initials}
    </div>
  );
}
