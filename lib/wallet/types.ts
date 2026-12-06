import type { SafetyLevel } from "@/lib/safety/score";

export interface HoldingRisk {
  level: SafetyLevel;
  /** Plain-English issues, worst first. */
  issues: string[];
  gtScore: number | null;
}

export interface WalletToken {
  mint: string;
  symbol: string;
  name: string;
  realizedUsd: number | null;
  unrealizedUsd: number | null;
  boughtUsd: number | null;
  soldUsd: number | null;
  /** Still holding some of it. */
  held: boolean;
  /** SOL, USDC and other majors are not risk-checked. */
  major: boolean;
  risk: HoldingRisk | null;
}

export interface WalletReport {
  address: string;
  realizedUsd: number | null;
  unrealizedUsd: number | null;
  totalTokens: number;
  tokens: WalletToken[];
  riskSummary: { checked: number; red: number; yellow: number; green: number };
}
