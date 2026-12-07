import { blinkPath } from "@/lib/blinks/action";
import type { SafetyLevel } from "@/lib/safety/score";

export interface Shareable {
  mint: string;
  poolAddress: string;
  symbol: string;
  safety: { score: number; level: SafetyLevel };
}

/** A Blink link: opens this token's card with Buy $1 / $5 / $10 in any Blink-ready app or wallet. */
export const blinkLink = (origin: string, mint: string) =>
  `https://dial.to/?action=solana-action:${encodeURIComponent(`${origin}${blinkPath(mint)}`)}`;

/**
 * What a share sends. Safer and caution tokens share as a Blink, so friends can buy with their
 * own wallet; red tokens never become Blinks and share a plain page link instead.
 */
export function shareContent(c: Shareable, origin = window.location.origin) {
  const blink = c.safety.level !== "red";
  return {
    blink,
    title: `$${c.symbol} on Tailswipe`,
    url: blink ? blinkLink(origin, c.mint) : `${origin}/token/${c.mint}?pool=${c.poolAddress}`,
    text: blink
      ? `$${c.symbol} on Tailswipe · safety ${c.safety.score}/100. Buy $1, $5 or $10 with your own wallet:`
      : `$${c.symbol} on Tailswipe · safety ${c.safety.score}/100 (high risk).`,
  };
}
