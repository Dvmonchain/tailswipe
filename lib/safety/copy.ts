/** Plain-English wording for the Safety Score, shared by the landing broadcast and /how-it-works. */
import { SAFETY_CONFIG } from "./config";

export const FACTOR_COPY: Record<keyof typeof SAFETY_CONFIG.weights, [string, string]> = {
  gtScore: [
    "GeckoTerminal score",
    "CoinGecko's own 0–100 trust score for the token: pool quality, transactions, creation and info.",
  ],
  liquidity: [
    "Liquidity depth",
    "How much money sits in the pool. Thin pools swing wildly and are hard to exit.",
  ],
  age: ["Pool age", "Brand-new pools are where most rugs happen. Older is safer."],
  holders: ["Holder spread", "How many holders there are, and how much the top 10 own."],
  txHealth: [
    "Trading health",
    "A healthy mix of buys and sells. Lots of buys and no sells is a warning sign.",
  ],
  volatility: ["Volatility", "Extreme 1h or 24h price moves. We use the worse of the two."],
};

export const FLAGS = [
  ["Honeypot", "CoinGecko flags the token as a honeypot (you can buy but not sell)."],
  ["Freeze authority", "The creator can freeze your tokens in your wallet."],
  ["Mint authority", "The creator can print unlimited new tokens."],
  [
    "Very low liquidity",
    `Less than $${(SAFETY_CONFIG.hard.minLiquidityUsd / 1000).toFixed(0)}K in the pool.`,
  ],
  [
    "No sells",
    `More than ${SAFETY_CONFIG.hard.honeypotPatternMinBuys} buys in 24h and zero sells: a classic honeypot pattern.`,
  ],
] as const;
