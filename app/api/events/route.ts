import { z } from "zod";
import { parseBody, rateLimit } from "@/lib/api/http";
import { trackSoon } from "@/lib/analytics";
import { CLIENT_EVENTS } from "@/lib/analytics/events";

const Body = z.object({ events: z.array(z.enum(CLIENT_EVENTS)).min(1).max(30) });

/** POST /api/events { events: [...] }: anonymous counters. Nothing identifying is stored. */
export async function POST(req: Request) {
  const limited = rateLimit(req, "events", 60);
  if (limited) return limited;
  const b = await parseBody(req, Body);
  if (!b.ok) return b.response;
  const counts = new Map<string, number>();
  for (const e of b.data.events) counts.set(e, (counts.get(e) ?? 0) + 1);
  for (const [e, n] of counts) trackSoon(e as (typeof CLIENT_EVENTS)[number], n);
  return new Response(null, { status: 204 });
}
