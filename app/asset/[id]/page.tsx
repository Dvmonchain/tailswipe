import type { Metadata } from "next";
import { after, connection } from "next/server";
import { Suspense } from "react";
import { AssetScreen, AssetScreenSkeleton } from "@/components/asset/AssetScreen";
import { CoinIdSchema } from "@/lib/assets/types";
import { getAssetDetail } from "@/lib/rwa/asset";
import { currentBuild } from "@/lib/rwa/resolver";
import { prefetchWithin } from "@/lib/serverPrefetch";

export const metadata: Metadata = {
  title: "Tokenized asset · Tailswipe",
};

/** One tokenized stock, ETF, commodity or pre-IPO token (id = CoinGecko coin id, e.g. "tesla-xstock"). */
export default function AssetPage(props: PageProps<"/asset/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl px-4 pt-20 lg:max-w-6xl lg:px-6 2xl:max-w-[1400px]">
          <AssetScreenSkeleton />
        </div>
      }
    >
      <AssetWithData {...props} />
    </Suspense>
  );
}

async function AssetWithData({ params }: PageProps<"/asset/[id]">) {
  await connection(); // live market data: always render at request time
  const { id } = await params;
  const r = CoinIdSchema.safeParse(id).success ? await prefetchWithin(() => getAssetDetail(id)) : null;
  const build = currentBuild();
  if (build) after(() => build.catch(() => {}));
  return <AssetScreen initial={r?.status === "ok" ? r.detail : null} />;
}
