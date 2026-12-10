import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { resolveAsset } from "@/lib/rwa/resolveAsset";
import { RwaPending } from "@/components/token/RwaPending";
import { Suspense } from "react";
import { TokenScreen, TokenScreenSkeleton } from "@/components/token/TokenScreen";
import { prefetchWithin } from "@/lib/serverPrefetch";
import { isSolanaAddress } from "@/lib/solana/address";
import { getTokenDetail } from "@/lib/token/detail";

export const metadata: Metadata = {
  title: "Token · Tailswipe",
};

/** The token address is a runtime param, so the screen renders inside Suspense (cacheComponents). */
export default function TokenPage(props: PageProps<"/token/[mint]">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl px-4 pt-20 lg:max-w-6xl lg:px-6 2xl:max-w-[1400px]">
          <TokenScreenSkeleton />
        </div>
      }
    >
      <TokenWithData {...props} />
    </Suspense>
  );
}

/** Streams the token's data into the HTML so the page paints without waiting on JavaScript (D30). */
async function TokenWithData({ params, searchParams }: PageProps<"/token/[mint]">) {
  await connection(); // live market data: always render at request time
  const { mint } = await params;
  const rawPool = (await searchParams).pool;
  const pool = typeof rawPool === "string" ? rawPool : null;
  const valid = isSolanaAddress(mint) && (!pool || isSolanaAddress(pool));
  // Tokenized stocks, ETFs, commodities and pre-IPO tokens have their own page (Quality Score,
  // buyability check, tokenized buy sheet): never treat them as memecoins.
  // resolveAsset is the one place that decides this, for every way a token is opened.
  // (The mint alone decides it: a stale or broken ?pool= on a shared link must not matter.)
  const resolved = isSolanaAddress(mint) ? await resolveAsset(mint) : null;
  if (resolved?.kind === "rwa") redirect(`/asset/${resolved.id}`);
  if (resolved?.kind === "rwa_pending") return <RwaPending />;
  const { detail, fetchedAt } = valid ? await loadDetail(mint, pool) : { detail: null, fetchedAt: 0 };
  return <TokenScreen initialDetail={detail} fetchedAt={fetchedAt} />;
}

async function loadDetail(mint: string, pool: string | null) {
  const detail = await prefetchWithin(() => getTokenDetail(mint, pool));
  return { detail, fetchedAt: detail ? Date.now() : 0 };
}
