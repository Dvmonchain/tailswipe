import type { Metadata } from "next";
import { after, connection } from "next/server";
import { Suspense } from "react";
import { SwipeScreen } from "@/components/swipe/SwipeScreen";
import { trackSoon } from "@/lib/analytics";
import { AssetTabSchema } from "@/lib/assets/types";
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
export default function SwipePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return (
    <Suspense fallback={<SwipeScreen initialFeed={null} />}>
      <SwipeWithFeed searchParams={searchParams} />
    </Suspense>
  );
}

async function SwipeWithFeed({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  // /swipe?class=stock opens that tab; the prefetched first page is only for All · Trending.
  const tab = AssetTabSchema.safeParse((await searchParams).class);
  if (tab.success && tab.data !== "all") return <SwipeScreen initialFeed={null} initialTab={tab.data} />;
  const schedule: Scheduler = (work) => after(() => work.catch(() => {}));
  const feed = await prefetchWithin(() =>
    getSwipeFeed({ assetClass: "all", mode: "trending", cursor: 1, showRisky: false }, schedule),
  );
  if (feed) trackSoon("feed_served");
  return <SwipeScreen initialFeed={feed} />;
}
