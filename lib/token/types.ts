import type { FeedCard } from "@/lib/feed/types";
import type { FactorResult, Reason } from "@/lib/safety/score";

export interface TokenDetail {
  card: FeedCard;
  safety: { factors: FactorResult[]; reasons: Reason[]; flags: string[] };
  lockedLiquidityPct: number | null;
  distribution: {
    top10: number | null;
    top11to20: number | null;
    top21to40: number | null;
    rest: number | null;
  } | null;
  developerHoldingPct: number | null;
  gtScore: number | null;
  description: string | null;
  websites: string[];
  twitter: string | null;
  telegram: string | null;
}

export interface TopHolder {
  rank: number;
  address: string;
  label: string | null;
  pct: number | null;
  valueUsd: number | null;
}
