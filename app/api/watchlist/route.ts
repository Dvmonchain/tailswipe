import { z } from "zod";
import { errorResponse, handleError, rateLimit } from "@/lib/api/http";
import { getCache } from "@/lib/cache";
import { SolanaAddressSchema } from "@/lib/solana/address";
import { verifyWalletSignature } from "@/lib/solana/verifySignature";
import { hashItems, mergeWatchlists, syncMessage, WATCH_MAX, WatchItemSchema } from "@/lib/watchlist/types";

const Body = z.object({
  wallet: SolanaAddressSchema,
  time: z.string().datetime(),
  items: z.array(WatchItemSchema).max(WATCH_MAX),
  /** Base64 Ed25519 signature of syncMessage(wallet, time, sha256(items)). */
  signature: z.string().max(200),
});

const MAX_AGE_MS = 5 * 60_000;
const TTL_SECONDS = 180 * 24 * 3600;

/**
 * POST /api/watchlist — sync a watchlist across devices by wallet. The wallet signs a message
 * (no transaction, no fees) proving it owns the address; the server merges the uploaded list with
 * the stored one and returns the result. Stored in Redis when configured, else in server memory.
 */
export async function POST(req: Request) {
  const limited = rateLimit(req, "watchlist", 20);
  if (limited) return limited;
  let body: z.infer<typeof Body>;
  try {
    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) return errorResponse(400, "BAD_REQUEST", "Invalid watchlist sync request.");
    body = parsed.data;
  } catch {
    return errorResponse(400, "BAD_REQUEST", "Invalid JSON.");
  }

  const age = Date.now() - Date.parse(body.time);
  if (!(age >= -60_000 && age <= MAX_AGE_MS)) {
    return errorResponse(400, "BAD_REQUEST", "This signature has expired. Please sync again.");
  }
  const message = syncMessage(body.wallet, body.time, await hashItems(body.items));
  const sig = Buffer.from(body.signature, "base64");
  if (!verifyWalletSignature(body.wallet, message, sig)) {
    return errorResponse(401, "UNAUTHORIZED", "The wallet signature didn't match.");
  }

  try {
    const key = `watch:v1:${body.wallet}`;
    const stored = (await getCache().get<unknown>(key)) ?? [];
    const prev = z.array(WatchItemSchema).safeParse(stored);
    const merged = mergeWatchlists(prev.success ? prev.data : [], body.items);
    await getCache().set(key, merged, TTL_SECONDS);
    return Response.json(
      { items: merged, syncedAt: new Date().toISOString() },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (e) {
    return handleError(e);
  }
}
