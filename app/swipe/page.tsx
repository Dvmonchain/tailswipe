import type { Metadata } from "next";
import { after, connection } from "next/server";
import { Suspense } from "react";
import { SwipeScreen } from "@/components/swipe/SwipeScreen";
import { trackSoon } from "@/lib/analytics";
import type { Scheduler } from "@/lib/feed/pipeline";
import { getSwipeFeed } from "@/lib/feed/swipe";
import { prefetchWithin } from "@/lib/serverPrefetch";

export const metadata: Metadata = {
  title: "Swipe · Tailswipe",
};

/**
 * The static shell (header, tabs, skeleton card) prerenders; the first page of
 * the default feed (All · Trending, risky hidden) streams into the same response so
 * the first card is in the HTML, not drawn after JavaScript loads (D30).
 */
export default function SwipePage() {
  return (
    <Suspense fallback={<SwipeScreen initialFeed={null} />}>
      <SwipeWithFeed />
    </Suspense>
  );
}

async function SwipeWithFeed() {
  await connection();
  const schedule: Scheduler = (work) => after(() => work.catch(() => {}));
  const feed = await prefetchWithin(() => getSwipeFeed({ assetClass: "all", mode: "trending", cursor: 1, showRisky: false }, schedule));
  if (feed) trackSoon("feed_served");
  return <SwipeScreen initialFeed={feed} />;
}
