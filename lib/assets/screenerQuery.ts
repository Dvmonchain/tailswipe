import { z } from "zod";
import { BuyStatusSchema } from "@/lib/rwa/buyStatus";
import { SORT_KEYS, type RowQuery } from "./query";
import { AssetTabSchema, type AssetTab } from "./types";

const bool = z
  .enum(["true", "false"])
  .default("false")
  .transform((v) => v === "true");

/** Query-string filters shared by the screener API and the CSV export. */
export const ScreenerQuerySchema = z.object({
  class: AssetTabSchema.default("all"),
  level: z.enum(["green", "yellow", "red"]).optional(),
  q: z.string().trim().max(64).optional(),
  issuer: z.string().trim().max(80).optional(),
  minLiquidity: z.coerce.number().min(0).optional(),
  minVolume: z.coerce.number().min(0).optional(),
  solanaOnly: bool,
  /**
   * Which rows: "buyable" (default) = on Solana and passed the $1 test buy, plus ones still being
   * checked with real liquidity; "solana" = every Solana token; "all" = including other chains
   * (internal tools only, e.g. the mint snapshot).
   */
  scope: z.enum(["buyable", "solana", "all"]).default("buyable"),
  buyStatus: BuyStatusSchema.optional(),
  showRisky: bool,
  sort: z.enum(SORT_KEYS).default("volume"),
  dir: z.enum(["asc", "desc"]).default("desc"),
  cursor: z.coerce.number().int().min(0).max(10_000).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type ScreenerQuery = z.infer<typeof ScreenerQuerySchema>;

export function toRowQuery(
  q: ScreenerQuery,
  page?: { offset: number; limit: number },
): { tab: AssetTab; rq: RowQuery } {
  return {
    tab: q.class,
    rq: {
      level: q.level,
      search: q.q,
      issuer: q.issuer,
      minLiquidity: q.minLiquidity,
      minVolume: q.minVolume,
      solanaOnly: q.solanaOnly || q.scope === "solana",
      feed: q.scope === "buyable" ? "buyable" : undefined,
      buyStatus: q.buyStatus,
      showRisky: q.showRisky,
      sort: q.sort,
      dir: q.dir,
      offset: page?.offset ?? q.cursor,
      limit: page?.limit ?? q.limit,
    },
  };
}
