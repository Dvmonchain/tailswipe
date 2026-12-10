import "server-only";
import type { AssetTab } from "@/lib/assets/types";
import { getRwaFeed } from "@/lib/rwa/feed";
import { currentBuild } from "@/lib/rwa/resolver";
import { interleave } from "./mixed";
import type { Scheduler } from "./pipeline";
import { getFeedResponse } from "./serve";
import type { FeedMode, FeedResponse, MemeFeedMode, RwaFeedMode } from "./types";

export const MEME_MODES = ["trending", "fresh", "safer"] as const;
export const RWA_MODES = ["movers", "liquid", "newest"] as const;

export interface SwipeFeedRequest {
  assetClass: AssetTab;
  mode?: FeedMode;
  cursor: number;
  showRisky: boolean;
  /** The deck's Risky switch: high-risk tokens only (memes and tokenized assets alike). */
  riskyOnly?: boolean;
  /** RWA class tabs: include assets that can't be bought on Solana right now (after buyable ones). */
  viewOnly?: boolean;
}

/**
 * One page of the Swipe feed for any asset-class tab (GET /api/feed and the /swipe first paint).
 * - meme: trending | fresh | safer (unchanged)
 * - all: the meme mode, with the most liquid tokenized assets mixed in (1 after every 3 memes)
 * - stock/etf/commodity/pre_ipo: movers | liquid | newest
 * A tokenized-asset build that's still running is handed to `schedule` so it can finish.
 */
export async function getSwipeFeed(req: SwipeFeedRequest, schedule: Scheduler): Promise<FeedResponse> {
  const { assetClass, cursor, showRisky, riskyOnly = false } = req;
  let body: FeedResponse;
  if (assetClass === "meme" || assetClass === "all") {
    const mode = (req.mode ?? "trending") as MemeFeedMode;
    body = await getFeedResponse({ mode, cursor, showRisky, riskyOnly }, schedule);
    if (assetClass === "all") {
      const rwa = await getRwaFeed({ tab: "all", mode: "liquid", cursor, showRisky, riskyOnly }).catch(
        () => null,
      );
      if (rwa) {
        // Same page number on both sides keeps paging simple; RWA leftovers on a page are skipped.
        const take = Math.max(2, Math.ceil(body.cards.length / 3));
        body = {
          ...body,
          cards: interleave(body.cards, rwa.cards.slice(0, take)),
          hiddenRisky: body.hiddenRisky + rwa.hiddenRisky,
        };
      }
    }
  } else {
    const mode = (req.mode ?? "liquid") as RwaFeedMode;
    body = await getRwaFeed({ tab: assetClass, mode, cursor, showRisky, riskyOnly, viewOnly: req.viewOnly });
  }
  const build = currentBuild();
  if (build) schedule(build.then(() => undefined));
  return body;
}
