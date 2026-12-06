"use client";

import { useCallback, useRef } from "react";
import { toast } from "sonner";
import type { FeedCard } from "@/lib/feed/types";
import { solscanTx } from "@/lib/swap/constants";
import { planBuy } from "@/lib/swap/plan";
import { useBalances } from "./balances";
import { useMoney, useRates } from "./rates";
import { useSettings } from "./settings";
import { track } from "./track";
import { useBuy } from "./useBuy";

/**
 * Swipe-right handler. Quick mode skips the buy sheet ONLY when every condition
 * holds: setting on, token green, wallet connected, balances known and
 * sufficient, SOL price loaded. The wallet approval is still required. In every
 * other case the full sheet opens (D24).
 */
export function useQuickBuy(openSheet: (card: FeedCard) => void, onBought?: (card: FeedCard) => void) {
  const { quickMode, defaultBuyUsd } = useSettings();
  const { data: balances } = useBalances();
  const { data: rates } = useRates();
  const { buy, connected } = useBuy();
  const money = useMoney();
  const busy = useRef(false);

  return useCallback(
    (card: FeedCard) => {
      const plan = planBuy({ amountUsd: defaultBuyUsd, pay: "SOL", solPriceUsd: rates?.sol.priceUsd, balances: balances ?? null });
      const eligible = quickMode && card.safety.level === "green" && connected && balances && !plan.problem && !busy.current;
      if (!eligible) return openSheet(card);

      busy.current = true;
      track("quick_buy");
      const id = toast.loading(`Quick buy ${money(defaultBuyUsd, { whole: true })} of ${card.symbol}: approve in your wallet…`);
      void buy(card, plan, { amountUsd: defaultBuyUsd, pay: "SOL" })
        .then((r) => {
          if (r.step === "success") {
            onBought?.(card);
            toast.success(`You sniped ${card.symbol}!`, {
              id,
              action: { label: "Solscan", onClick: () => window.open(solscanTx(r.signature), "_blank", "noopener") },
            });
          } else if (r.step === "error") {
            toast.error(r.message, { id });
          } else {
            toast.dismiss(id);
          }
        })
        .finally(() => {
          busy.current = false;
        });
    },
    [quickMode, defaultBuyUsd, rates?.sol.priceUsd, balances, connected, buy, money, openSheet, onBought],
  );
}
