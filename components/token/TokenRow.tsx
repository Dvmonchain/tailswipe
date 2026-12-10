"use client";

import { AssetTitle } from "@/components/ui/AssetTitle";
import Link from "next/link";
import { TokenAvatar } from "@/components/token/TokenAvatar";
import { useMoney } from "@/lib/client/rates";
import type { SafetyLevel } from "@/lib/safety/score";
import { cn } from "@/lib/utils";

const DOT: Record<SafetyLevel, string> = { green: "bg-safe", yellow: "bg-warn", red: "bg-danger" };
const DOT_LABEL: Record<SafetyLevel, string> = { green: "Safer", yellow: "Caution", red: "High risk" };

/** Compact list row: logo, name, tiny-price, 24h change and one market figure. */
export function TokenRow({
  mint,
  poolAddress,
  symbol,
  name,
  imageUrl,
  priceUsd,
  change24hPct,
  figureUsd,
  figureLabel,
  figureText,
  changeLabel = "24h",
  level,
  onNavigate,
  trailing,
  className,
  href,
  levelLabel,
  fullName,
}: {
  /** Full CoinGecko name for the tooltip (tokenized assets). */
  fullName?: string | null;
  /** Overrides the level word (e.g. "Quality: Strong" for tokenized assets). */
  levelLabel?: string;
  /** Overrides the default /token/[mint] link (e.g. /asset/[id] for tokenized stocks). */
  href?: string;
  mint: string;
  poolAddress?: string | null;
  symbol: string;
  name: string;
  imageUrl: string | null;
  priceUsd: number | null;
  change24hPct: number | null;
  figureUsd?: number | null;
  figureLabel?: string;
  /** Shown instead of the money figure (e.g. "Since Feb 2026"). */
  figureText?: string | null;
  /** What the % means, for screen readers (default "24h"). */
  changeLabel?: string;
  level?: SafetyLevel;
  onNavigate?: () => void;
  trailing?: React.ReactNode;
  className?: string;
}) {
  const money = useMoney();
  const up = (change24hPct ?? 0) >= 0;
  return (
    <div
      className={cn("group flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/[0.04]", className)}
    >
      <Link
        href={href ?? `/token/${mint}${poolAddress ? `?pool=${poolAddress}` : ""}`}
        onClick={onNavigate}
        className="flex min-w-0 flex-1 items-center gap-3 focus-visible:outline-none"
      >
        <span className="relative shrink-0">
          <TokenAvatar src={imageUrl} symbol={symbol} size={40} className="rounded-xl" />
          {level && (
            <span
              className={cn(
                "ring-background absolute -right-0.5 -bottom-0.5 size-3 rounded-full ring-2",
                DOT[level],
              )}
              title={levelLabel ?? DOT_LABEL[level]}
            >
              <span className="sr-only">{levelLabel ?? DOT_LABEL[level]}</span>
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <AssetTitle
            name={name}
            fullName={fullName}
            size="row"
            className="block leading-snug font-semibold"
          />
          <span className="text-muted-foreground block truncate font-mono text-[13px] tabular-nums">
            {money(priceUsd, { subscript: true })}
          </span>
        </span>
        <span className="shrink-0 text-right">
          {figureText ? (
            <span className="block text-[13px] font-semibold whitespace-nowrap" title={figureLabel}>
              {figureText}
            </span>
          ) : (
            figureUsd !== undefined && (
              <span className="block font-mono text-[14px] font-semibold tabular-nums" title={figureLabel}>
                {money(figureUsd, { compact: true })}
              </span>
            )
          )}
          <span
            className={cn(
              "block font-mono text-[13px] tabular-nums",
              change24hPct === null ? "text-muted-foreground" : up ? "text-safe" : "text-danger",
            )}
          >
            <span className="sr-only">{changeLabel} change </span>
            {change24hPct === null ? "—" : `${up ? "+" : ""}${change24hPct.toFixed(1)}%`}
          </span>
        </span>
      </Link>
      {trailing}
    </div>
  );
}
