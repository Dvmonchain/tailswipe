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
  const { quickMode, defaultBuyUsd, rwaNoticeSeen } = useSettings();
  const { data: balances } = useBalances();
  const { data: rates } = useRates();
  const { buy, connected } = useBuy();
  const money = useMoney();
  const busy = useRef(false);

  return useCallback(
    (card: FeedCard) => {
      // Tokenized assets pay with USDC when the wallet has some (SOL otherwise).
      const pay = card.rwa && (balances?.usdcUnits ?? 0) >= 1_000_000 ? "USDC" : "SOL";
      const plan = planBuy({
        amountUsd: defaultBuyUsd,
        pay,
        solPriceUsd: rates?.sol.priceUsd,
        balances: balances ?? null,
      });
      // RWAs: the sheet opens until the eligibility notice was seen, and while buys wait for market hours.
      // Quick buy only for assets whose $1 test buy passed on Solana (the sheet re-tests with the wallet).
      const rwaReady =
        !card.rwa ||
        (rwaNoticeSeen &&
          card.rwa.tradable === true &&
          card.rwa.buyStatus === "buyable" &&
          card.rwa.buyReason === "ok");
      const eligible =
        quickMode &&
        card.safety.level === "green" &&
        rwaReady &&
        connected &&
        balances &&
        !plan.problem &&
        !busy.current;
      if (!eligible) return openSheet(card);

      busy.current = true;
      track("quick_buy");
      const id = toast.loading(
        `Quick buy ${money(defaultBuyUsd, { whole: true })} of ${card.symbol}: approve in your wallet…`,
      );
      void buy(card, plan, { amountUsd: defaultBuyUsd, pay })
        .then((r) => {
          if (r.step === "success") {
            onBought?.(card);
            toast.success(`You sniped ${card.symbol}!`, {
              id,
              action: {
                label: "Solscan",
                onClick: () => window.open(solscanTx(r.signature), "_blank", "noopener"),
              },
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
    [
      quickMode,
      defaultBuyUsd,
      rwaNoticeSeen,
      rates?.sol.priceUsd,
      balances,
      connected,
      buy,
      money,
      openSheet,
      onBought,
    ],
  );
}
