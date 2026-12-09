import "server-only";
import { z } from "zod";
import { getCache } from "@/lib/cache";
import { cgGet } from "@/lib/coingecko/client";
import { CoinIdSchema } from "@/lib/assets/types";

/**
 * "How to get access" link for restricted tokens: the first official homepage CoinGecko lists for
 * the token (/coins/{id} → links.homepage), e.g. https://xstocks.com/. Never guessed: no homepage
 * on CoinGecko = no link. Fetched only for restricted assets, cached a day.
 */
const TTL_SECONDS = 24 * 60 * 60;
const key = (id: string) => `rwa:site:v1:${id}`;

const CoinLinksSchema = z
  .object({
    links: z
      .object({ homepage: z.array(z.string()).nullable().optional() })
      .passthrough()
      .nullable()
      .optional(),
  })
  .passthrough();

/** First https homepage, or null. Pure. */
export function pickHomepage(homepage: readonly string[] | null | undefined): string | null {
  for (const h of homepage ?? []) {
    const s = h.trim();
    try {
      const u = new URL(s);
      if (u.protocol === "https:") return u.toString();
    } catch {
      // not a URL
    }
  }
  return null;
}

const pending = new Set<string>();

/** Cached sites for these coin ids ("" = looked up, none). Missing ones are fetched in the background. */
export async function peekIssuerSites(ids: string[]): Promise<Map<string, string | null>> {
  const cache = getCache();
  const out = new Map<string, string | null>();
  const missing: string[] = [];
  await Promise.all(
    ids.map(async (id) => {
      const v = await cache.get<string>(key(id));
      if (v === undefined) missing.push(id);
      else out.set(id, v || null);
    }),
  );
  if (missing.length) void fetchSites(missing);
  return out;
}

async function fetchSites(ids: string[]) {
  for (const id of ids) {
    if (pending.has(id) || !CoinIdSchema.safeParse(id).success) continue;
    pending.add(id);
    try {
      const d = await cgGet(
        `/coins/${id}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false&sparkline=false`,
        CoinLinksSchema,
        TTL_SECONDS,
      );
      await getCache().set(key(id), pickHomepage(d.links?.homepage) ?? "", TTL_SECONDS);
    } catch {
      // Try again on a later request.
    } finally {
      pending.delete(id);
    }
  }
}
