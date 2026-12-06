import type { SafetyLevel } from "@/lib/safety/score";

/** The only data a summary (AI or template) may use. */
export interface SummaryInput {
  poolAddress: string;
  symbol: string;
  name: string;
  dex: string | null;
  ageHours: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  change1hPct: number | null;
  change24hPct: number | null;
  holders: number | null;
  level: SafetyLevel;
  score: number;
  /** Most important negative reason, if any. */
  topRisk: string | null;
  reasons: string[];
}

export interface SummaryResponse {
  summaries: Record<string, string>;
  /** False when the server has no Anthropic key (template summaries only). */
  enabled: boolean;
}
