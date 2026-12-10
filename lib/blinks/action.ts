import type { FeedCard } from "@/lib/feed/types";
import { formatUsdCompact, renderMoneyTokens } from "@/lib/format";
import { BUY_PRESETS_USD, BLINK_MAX_USD } from "@/lib/swap/constants";
import type { ActionGetResponse } from "./spec";

export const LEVEL_LABEL = { green: "Safer", yellow: "Caution", red: "High risk" } as const;

export const blinkPath = (mint: string) => `/api/actions/buy/${mint}`;

/** The Blink for one token: safety badge + summary, then Buy $1 / $5 / $10 / custom (D31). */
export function buildActionGet(card: FeedCard, origin: string): ActionGetResponse {
  const base = `${origin}${blinkPath(card.mint)}`;
  const summary = renderMoneyTokens(card.summary, formatUsdCompact);
  const level = card.safety.level;
  const description = [
    `${LEVEL_LABEL[level]} · Safety Score ${card.safety.score}/100.`,
    summary,
    "You approve every buy in your wallet. Not financial advice. Data by CoinGecko API.",
  ].join(" ");

  const action: ActionGetResponse = {
    type: "action",
    icon: `${origin}/api/actions/image/${card.mint}`,
    title: `Buy ${card.symbol} on Tailswipe`,
    description,
    label: `Buy ${card.symbol}`,
    links: {
      actions: [
        ...BUY_PRESETS_USD.map((usd) => ({
          type: "transaction" as const,
          label: `Buy $${usd}`,
          href: `${base}?amount=${usd}`,
        })),
        {
          type: "transaction" as const,
          label: "Buy",
          href: `${base}?amount={amount}`,
          parameters: [
            {
              name: "amount",
              label: `Amount in USD (max $${BLINK_MAX_USD})`,
              type: "number" as const,
              required: true,
              min: 1,
              max: BLINK_MAX_USD,
            },
          ],
        },
      ],
    },
  };

  // Same rule as the app: no one-tap buys on high-risk tokens.
  if (level === "red") {
    action.disabled = true;
    action.error = {
      message: "High risk: Tailswipe doesn't offer quick buys on this token. Open it in the app to see why.",
    };
  }
  return action;
}
