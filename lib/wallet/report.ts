import "server-only";
import { CoinGeckoError } from "@/lib/coingecko/client";
import { getTokenInfo, getWalletPnl } from "@/lib/coingecko/endpoints";
import type { TokenInfo } from "@/lib/coingecko/schemas";
import { EXCLUDED_MINTS } from "@/lib/feed/excluded";
import { num } from "@/lib/format";
import { toTriState } from "@/lib/safety/score";
import type { HoldingRisk, WalletReport, WalletToken } from "./types";

/** Max held tokens we risk-check per wallet (each is a cached token_info call). */
const MAX_CHECKS = 12;
const CHECK_BUDGET_MS = 6_000;

/**
 * Quick holding risk from CoinGecko token info only (no pool data): hard
 * flags → red; weak or missing GeckoTerminal score → yellow. Exported for tests.
 */
export function holdingRisk(info: TokenInfo | null): HoldingRisk {
  if (!info) return { level: "yellow", issues: ["No CoinGecko data for this token"], gtScore: null };
  const issues: string[] = [];
  let red = false;
  if (toTriState(info.is_honeypot) === "yes") {
    issues.push("Flagged as a honeypot");
    red = true;
  }
  if (toTriState(info.freeze_authority) === "yes") {
    issues.push("Creator can freeze tokens");
    red = true;
  }
  if (toTriState(info.mint_authority) === "yes") {
    issues.push("Creator can mint more");
    red = true;
  }
  const gt = info.gt_score ?? null;
  if (gt === null) issues.push("No GeckoTerminal score");
  else if (gt < 45) issues.push(`Low GeckoTerminal score (${Math.round(gt)})`);
  const level = red ? "red" : gt === null || gt < 45 ? "yellow" : "green";
  return { level, issues, gtScore: gt };
}

async function infoOrNull(mint: string): Promise<TokenInfo | null> {
  try {
    return (await getTokenInfo(mint)).data.attributes;
  } catch (e) {
    if (e instanceof CoinGeckoError && e.code === "NOT_FOUND") return null;
    throw e;
  }
}

export async function getWalletReport(address: string): Promise<WalletReport> {
  const pnl = (await getWalletPnl(address)).data.attributes;
  const tokens: WalletToken[] = pnl.token_stats
    .filter((t) => t.network === "solana")
    .map((t) => {
      const x = t as typeof t & {
        total_buy_token_amount?: string | null;
        total_sell_token_amount?: string | null;
      };
      const bought = num(x.total_buy_token_amount) ?? 0;
      const sold = num(x.total_sell_token_amount) ?? 0;
      return {
        mint: t.address,
        symbol: t.symbol ?? "???",
        name: t.name ?? t.symbol ?? "Unknown",
        realizedUsd: num(t.realized_pnl_usd),
        unrealizedUsd: num(t.unrealized_pnl_usd),
        boughtUsd: num(t.total_buy_usd),
        soldUsd: num(t.total_sell_usd),
        held: num(t.unrealized_pnl_usd) !== null || bought > sold * 1.0001,
        major: EXCLUDED_MINTS.has(t.address),
        risk: null,
      };
    });

  const toCheck = tokens
    .filter((t) => t.held && !t.major)
    .sort((a, b) => (b.boughtUsd ?? 0) - (a.boughtUsd ?? 0))
    .slice(0, MAX_CHECKS);
  const checks = Promise.all(
    toCheck.map(async (t) => {
      try {
        t.risk = holdingRisk(await infoOrNull(t.mint));
      } catch {
        // leave unchecked
      }
    }),
  );
  await Promise.race([checks, new Promise((r) => setTimeout(r, CHECK_BUDGET_MS))]);

  const checked = tokens.filter((t) => t.risk);
  return {
    address,
    realizedUsd: num(pnl.total_realized_pnl_usd),
    unrealizedUsd: num(pnl.total_unrealized_pnl_usd),
    totalTokens: pnl.total_tokens ?? tokens.length,
    tokens: tokens.map((t) => ({ ...t })),
    riskSummary: {
      checked: checked.length,
      red: checked.filter((t) => t.risk!.level === "red").length,
      yellow: checked.filter((t) => t.risk!.level === "yellow").length,
      green: checked.filter((t) => t.risk!.level === "green").length,
    },
  };
}
