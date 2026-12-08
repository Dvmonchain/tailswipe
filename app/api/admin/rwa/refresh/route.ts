import { timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { errorResponse } from "@/lib/api/http";
import { env } from "@/lib/env";
import { rebuildUniverse } from "@/lib/rwa/resolver";

export const maxDuration = 300;

function authorized(req: Request) {
  const secret = env.ADMIN_SECRET;
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!secret || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * GET /api/admin/rwa/refresh with header `Authorization: Bearer <ADMIN_SECRET>`.
 * Rebuilds the RWA universe in the background. Disabled (404) when ADMIN_SECRET is unset.
 */
export async function GET(req: Request) {
  if (!env.ADMIN_SECRET) return errorResponse(404, "NOT_FOUND", "Not found");
  if (!authorized(req)) return errorResponse(401, "BAD_REQUEST", "Unauthorized");
  after(() => rebuildUniverse().catch(() => {}));
  return Response.json({ ok: true, started: new Date().toISOString() });
}
