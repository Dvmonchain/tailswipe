import { connection } from "next/server";
import { getCache } from "@/lib/cache";
import { integrationStatus } from "@/lib/env";

/** GET /api/health — which integrations are configured. Booleans only, never values. */
export async function GET() {
  await connection(); // always evaluate at request time
  return Response.json({
    ok: true,
    integrations: integrationStatus(),
    cache: getCache().kind,
    time: new Date().toISOString(),
  });
}
